"use client";

import { createAvalancheWalletClient, createPChainClient } from "@avalanche-sdk/client";
import { avalancheMainnet as avalanche, avalancheFujiChain as avalancheFuji } from "./chains";
import type { NetworkId } from "./acp77";

export interface CoreBatchTxItem {
  validationId: string;
  nodeId: string;
  balanceInAvax: number;
}

export type BatchTxStatus = "queued" | "preparing" | "signing" | "confirming" | "committed" | "failed";

export interface BatchTxProgress {
  validationId: string;
  nodeId: string;
  balanceInAvax: number;
  status: BatchTxStatus;
  txHash?: string;
  error?: string;
}

interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
  isAvalanche?: boolean;
}

declare global {
  interface Window {
    avalanche?: Eip1193Provider;
  }
}

export function hasCoreWallet(): boolean {
  if (typeof window === "undefined") return false;
  return typeof window.avalanche?.request === "function";
}

export async function connectCoreWallet(network: NetworkId): Promise<{
  evmAddress: string;
  pChainAddress: string;
}> {
  if (!hasCoreWallet() || !window.avalanche) {
    throw new Error("Core Wallet browser extension not detected. Install Core or copy the platform-cli script below.");
  }

  const accounts = (await window.avalanche.request({
    method: "eth_requestAccounts",
  })) as string[];
  const evmAddress = accounts?.[0];
  if (!evmAddress) {
    throw new Error("No account returned by Core Wallet.");
  }

  const client = createAvalancheWalletClient({
    chain: network === "fuji" ? avalancheFuji : avalanche,
    transport: { type: "custom", provider: window.avalanche as never },
  });

  const pChainAddress = await client.getAccountPubKey().then(() =>
    (window.avalanche!.request({ method: "avalanche_getAccountPubKey" }) as Promise<{ xp?: string }>)
      .then((res) => res?.xp || evmAddress)
      .catch(() => evmAddress),
  ).catch(() => evmAddress);

  return { evmAddress, pChainAddress };
}

async function waitForPChainCommitted(txID: string, network: NetworkId, maxAttempts = 25): Promise<void> {
  const pClient = createPChainClient({
    chain: network === "fuji" ? avalancheFuji : avalanche,
    transport: { type: "http" },
  });

  for (let i = 0; i < maxAttempts; i++) {
    const status = await pClient.getTxStatus({ txID });
    if (status.status === "Committed") return;
    if (status.status === "Dropped") {
      throw new Error(`P-Chain dropped transaction ${txID}`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Timed out waiting for P-Chain confirmation on ${txID}`);
}

export async function runCoreBatchTopUp(
  network: NetworkId,
  items: CoreBatchTxItem[],
  onProgress: (list: BatchTxProgress[]) => void,
): Promise<BatchTxProgress[]> {
  if (!hasCoreWallet() || !window.avalanche) {
    throw new Error("Core Wallet extension is required for browser signing. Use the Fuji sandbox or platform-cli script instead.");
  }

  const state: BatchTxProgress[] = items.map((it) => ({
    ...it,
    status: "queued",
  }));
  onProgress([...state]);

  const client = createAvalancheWalletClient({
    chain: network === "fuji" ? avalancheFuji : avalanche,
    transport: { type: "custom", provider: window.avalanche as never },
  });

  for (let i = 0; i < state.length; i++) {
    const current = state[i];
    try {
      state[i] = { ...current, status: "preparing" };
      onProgress([...state]);

      const balanceInNanoAvax = BigInt(Math.round(current.balanceInAvax * 1_000_000_000));
      const txnRequest = await client.pChain.prepareIncreaseL1ValidatorBalanceTxn({
        validationId: current.validationId,
        balanceInNanoAvax,
      });

      state[i] = { ...state[i], status: "signing" };
      onProgress([...state]);

      const result = await client.sendXPTransaction(txnRequest);
      const txHash = result.txHash;

      state[i] = { ...state[i], status: "confirming", txHash };
      onProgress([...state]);

      await waitForPChainCommitted(txHash, network);
      state[i] = { ...state[i], status: "committed", txHash };
      onProgress([...state]);
    } catch (err) {
      state[i] = {
        ...state[i],
        status: "failed",
        error: err instanceof Error ? err.message : "Transaction rejected or failed",
      };
      onProgress([...state]);
    }
  }

  return state;
}
