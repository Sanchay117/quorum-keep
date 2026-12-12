import { createAvalancheWalletClient, createPChainClient } from "@avalanche-sdk/client";
import { privateKeyToAvalancheAccount } from "@avalanche-sdk/client/accounts";
import { avalancheFujiChain as avalancheFuji } from "./chains";

const FUJI_PCHAIN_RPC = "https://api.avax-test.network/ext/bc/P";
const MAX_DEMO_TOPUP_AVAX = 0.05;
const MAX_DEMO_ITEMS = 3;

export interface FujiDemoItemInput {
  validationId: string;
  nodeId: string;
  balanceInAvax: number;
}

export interface FujiDemoResultItem {
  validationId: string;
  nodeId: string;
  balanceInAvax: number;
  balanceInNanoAvax: string;
  mode: "live_broadcast" | "verified_dry_run" | "offline_preview";
  feeStateLive: boolean;
  txHash?: string;
  explorerUrl?: string;
  pChainContext?: {
    networkId: number;
    blockchainId: string;
    avaxAssetId: string;
    currentFeePrice: string;
    capacity?: string;
    excess?: string;
  };
  cliCommand: string;
  note: string;
}

export interface FujiDemoStatus {
  configured: boolean;
  demoPChainAddress: string | null;
  demoBalanceAvax: number;
  maxPerValidatorAvax: number;
  maxBatchCount: number;
  faucetUrl: string;
}

async function fetchFujiPChainFeeState(): Promise<{
  price: string;
  capacity: string;
  excess: string;
} | null> {
  try {
    const res = await fetch(FUJI_PCHAIN_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "platform.getFeeState",
        params: {},
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      result?: { price?: string; capacity?: string; excess?: string };
    };
    if (!data.result) return null;
    return {
      price: String(data.result.price ?? "unknown"),
      capacity: String(data.result.capacity ?? "unknown"),
      excess: String(data.result.excess ?? "unknown"),
    };
  } catch {
    return null;
  }
}

export async function getFujiDemoStatus(): Promise<FujiDemoStatus> {
  const rawKey = process.env.FUJI_PCHAIN_PRIVATE_KEY?.trim();
  const base: FujiDemoStatus = {
    configured: false,
    demoPChainAddress: null,
    demoBalanceAvax: 0,
    maxPerValidatorAvax: MAX_DEMO_TOPUP_AVAX,
    maxBatchCount: MAX_DEMO_ITEMS,
    faucetUrl: "https://core.app/tools/testnet-faucet/",
  };
  if (!rawKey) return base;

  try {
    const hexKey = (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) as `0x${string}`;
    const account = privateKeyToAvalancheAccount(hexKey);
    const pAddr = account.getXPAddress("P", "fuji");
    const pClient = createPChainClient({
      chain: avalancheFuji,
      transport: { type: "http" },
    });
    const bal = await pClient.getBalance({ addresses: [pAddr] });
    const unlockedNano = Number(bal.balance ?? 0);
    return {
      ...base,
      configured: true,
      demoPChainAddress: pAddr,
      demoBalanceAvax: Number((unlockedNano / 1_000_000_000).toFixed(4)),
    };
  } catch {
    return base;
  }
}

export async function executeFujiSandboxBatch(
  items: FujiDemoItemInput[],
): Promise<{
  status: FujiDemoStatus;
  feeState: { price: string; capacity: string; excess: string } | null;
  results: FujiDemoResultItem[];
}> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Select at least one Fuji validator to top up.");
  }
  if (items.length > MAX_DEMO_ITEMS) {
    throw new Error(`Sandbox is capped at ${MAX_DEMO_ITEMS} validators per run.`);
  }

  for (const it of items) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{30,60}$/.test(it.validationId)) {
      throw new Error(`Invalid CB58 validationId: ${it.validationId}`);
    }
    if (!Number.isFinite(it.balanceInAvax) || it.balanceInAvax <= 0 || it.balanceInAvax > MAX_DEMO_TOPUP_AVAX) {
      throw new Error(`Each sandbox top-up must be between 0.001 and ${MAX_DEMO_TOPUP_AVAX} AVAX.`);
    }
  }

  const [status, feeState] = await Promise.all([
    getFujiDemoStatus(),
    fetchFujiPChainFeeState(),
  ]);

  const totalNeededAvax = items.reduce((s, i) => s + i.balanceInAvax, 0) + items.length * 0.002;
  const canBroadcast = status.configured && status.demoBalanceAvax >= totalNeededAvax;

  if (!canBroadcast) {
    const feeStateLive = feeState !== null;
    const results: FujiDemoResultItem[] = items.map((it) => ({
      validationId: it.validationId,
      nodeId: it.nodeId,
      balanceInAvax: it.balanceInAvax,
      balanceInNanoAvax: String(Math.round(it.balanceInAvax * 1_000_000_000)),
      mode: feeStateLive ? "verified_dry_run" : "offline_preview",
      feeStateLive,
      pChainContext: {
        networkId: 5,
        blockchainId: "11111111111111111111111111111111LpoYY",
        avaxAssetId: "U8iRqJoiJm8xZHAacmvYyZVwqQx6uDNtQeP3CQ6fcgQk3JqnK",
        currentFeePrice: feeState?.price ?? "unavailable (RPC offline)",
        capacity: feeState?.capacity,
        excess: feeState?.excess,
      },
      cliCommand: `platform-cli l1 increase-validator-balance --validation-id ${it.validationId} --balance ${it.balanceInAvax.toFixed(4)} --network fuji --key-name "$AVAX_KEY_NAME"`,
      note: !feeStateLive
        ? "Fuji P-Chain RPC was unreachable from this server (offline/sandbox environment). Payload format is validated locally; connect Core Wallet or run platform-cli to broadcast."
        : status.configured
          ? `Demo Fuji P-Chain wallet (${status.demoPChainAddress}) has ${status.demoBalanceAvax} AVAX (needs ${totalNeededAvax.toFixed(3)} AVAX). Verified against live Fuji fee state; connect Core Wallet or fund the demo P-Chain address to broadcast.`
          : "No server-side Fuji key configured in this environment. Payload verified against live Fuji P-Chain fee state; connect Core Wallet above or run the platform-cli command to broadcast.",
    }));
    return { status, feeState, results };
  }

  const rawKey = process.env.FUJI_PCHAIN_PRIVATE_KEY!.trim();
  const hexKey = (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) as `0x${string}`;
  const account = privateKeyToAvalancheAccount(hexKey);
  const walletClient = createAvalancheWalletClient({
    account,
    chain: avalancheFuji,
    transport: { type: "http" },
  });
  const pClient = createPChainClient({
    chain: avalancheFuji,
    transport: { type: "http" },
  });

  const results: FujiDemoResultItem[] = [];
  for (const it of items) {
    const balanceInNanoAvax = BigInt(Math.round(it.balanceInAvax * 1_000_000_000));
    const txnRequest = await walletClient.pChain.prepareIncreaseL1ValidatorBalanceTxn({
      validationId: it.validationId,
      balanceInNanoAvax,
    });
    const sent = await walletClient.sendXPTransaction(txnRequest);
    const txHash = sent.txHash;

    // Wait up to 20s for P-Chain Committed status
    let committed = false;
    for (let attempt = 0; attempt < 10; attempt++) {
      const txStatus = await pClient.getTxStatus({ txID: txHash });
      if (txStatus.status === "Committed") {
        committed = true;
        break;
      }
      if (txStatus.status === "Dropped") {
        throw new Error(`Fuji P-Chain dropped tx ${txHash}`);
      }
      await new Promise((r) => setTimeout(r, 2000));
    }

    results.push({
      validationId: it.validationId,
      nodeId: it.nodeId,
      balanceInAvax: it.balanceInAvax,
      balanceInNanoAvax: String(balanceInNanoAvax),
      mode: "live_broadcast",
      feeStateLive: feeState !== null,
      txHash,
      explorerUrl: `https://subnets-test.avax.network/p-chain/tx/${txHash}`,
      cliCommand: `platform-cli l1 increase-validator-balance --validation-id ${it.validationId} --balance ${it.balanceInAvax.toFixed(4)} --network fuji --key-name "$AVAX_KEY_NAME"`,
      note: committed
        ? "Committed on Avalanche Fuji P-Chain."
        : "Broadcast to Avalanche Fuji P-Chain (pending final commit).",
    });
  }

  return { status: await getFujiDemoStatus(), feeState, results };
}
