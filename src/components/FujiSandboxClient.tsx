"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Loader2, Play, ShieldCheck, Wallet } from "lucide-react";
import { formatAvax, formatRunway, type L1FleetSummary } from "@/lib/acp77";
import { connectCoreWallet, hasCoreWallet, runCoreBatchTopUp, type BatchTxProgress } from "@/lib/core-wallet";
import { explorerPChainTxUrl } from "@/lib/avalanche";
import type { FujiDemoResultItem, FujiDemoStatus } from "@/lib/pchain-fuji";

interface FujiSandboxClientProps {
  fujiFleets: L1FleetSummary[];
  source: "live" | "snapshot";
  fetchedAtIso: string;
  initialDemoStatus: FujiDemoStatus;
}

export function FujiSandboxClient({
  fujiFleets,
  source,
  fetchedAtIso,
  initialDemoStatus,
}: FujiSandboxClientProps) {
  // Pick active Fuji fleets that have live validators
  const candidateFleets = useMemo(
    () => fujiFleets.filter((f) => f.activeValidators > 0).slice(0, 12),
    [fujiFleets],
  );
  const [selectedSubnetId, setSelectedSubnetId] = useState(
    candidateFleets[0]?.subnetId ?? fujiFleets[0]?.subnetId ?? "",
  );
  const activeFleet = useMemo(
    () => candidateFleets.find((f) => f.subnetId === selectedSubnetId) ?? candidateFleets[0] ?? null,
    [candidateFleets, selectedSubnetId],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const first = candidateFleets[0];
    if (!first) return [];
    return first.validators
      .filter((v) => v.remainingNanoAvax > 0)
      .slice(0, 2)
      .map((v) => v.validationId);
  });

  const [amountPerNode, setAmountPerNode] = useState("0.02");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoStatus, setDemoStatus] = useState<FujiDemoStatus>(initialDemoStatus);
  const [feeState, setFeeState] = useState<{ price: string; capacity: string; excess: string } | null>(null);
  const [results, setResults] = useState<FujiDemoResultItem[]>([]);
  const [coreProgress, setCoreProgress] = useState<BatchTxProgress[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function selectFleet(subnetId: string) {
    setSelectedSubnetId(subnetId);
    setResults([]);
    setCoreProgress([]);
    setError(null);
    const f = candidateFleets.find((x) => x.subnetId === subnetId);
    if (f) {
      setSelectedIds(
        f.validators
          .filter((v) => v.remainingNanoAvax > 0)
          .slice(0, 2)
          .map((v) => v.validationId),
      );
    }
  }

  function toggleValidator(validationId: string) {
    setSelectedIds((prev) => {
      if (prev.includes(validationId)) return prev.filter((id) => id !== validationId);
      if (prev.length >= 3) return prev; // sandbox cap = 3
      return [...prev, validationId];
    });
  }

  const selectedItems = useMemo(() => {
    if (!activeFleet) return [];
    const amt = Number(amountPerNode) || 0.02;
    return activeFleet.validators
      .filter((v) => selectedIds.includes(v.validationId))
      .map((v) => ({
        validationId: v.validationId,
        nodeId: v.nodeId,
        currentAvax: v.remainingAvax,
        currentDays: v.daysRemaining,
        balanceInAvax: Math.min(0.05, Math.max(0.001, amt)),
      }));
  }, [activeFleet, selectedIds, amountPerNode]);

  async function runServerSandbox() {
    if (selectedItems.length === 0) return;
    setRunning(true);
    setError(null);
    setResults([]);
    try {
      const res = await fetch("/api/fuji-topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: selectedItems.map((it) => ({
            validationId: it.validationId,
            nodeId: it.nodeId,
            balanceInAvax: it.balanceInAvax,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sandbox request failed");
      setDemoStatus(data.status);
      setFeeState(data.feeState);
      setResults(data.results ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run Fuji sandbox");
    } finally {
      setRunning(false);
    }
  }

  async function runWithCoreWallet() {
    if (selectedItems.length === 0) return;
    setRunning(true);
    setError(null);
    setCoreProgress([]);
    try {
      await connectCoreWallet("fuji");
      await runCoreBatchTopUp(
        "fuji",
        selectedItems.map((it) => ({
          validationId: it.validationId,
          nodeId: it.nodeId,
          balanceInAvax: it.balanceInAvax,
        })),
        (p) => setCoreProgress(p),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Core Wallet transaction failed");
    } finally {
      setRunning(false);
    }
  }

  async function copyCmd(id: string, cmd: string) {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="animate-rise">
        <div className="eyebrow text-[var(--accent)]">No sign-up · Live Avalanche Fuji P-Chain</div>
        <h1 className="heading-display mt-1 text-[34px] text-[var(--ink)] sm:text-[44px]">
          Test a permissionless ACP-77 batch top-up
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--ink-muted)]">
          Pick up to three live Fuji testnet L1 validators below. Because{" "}
          <code className="font-mono text-[13px] text-[var(--ink)]">IncreaseL1ValidatorBalanceTx</code>{" "}
          is permissionless on P-Chain, you do not need to own these validators and you never touch their signing keys.
        </p>
      </div>

      {/* Honest status banner */}
      <div className="card-subtle mt-5 flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-[13px]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
          <div>
            <span className="font-medium text-[var(--ink)]">
              {demoStatus.configured && demoStatus.demoBalanceAvax >= 0.05
                ? `Live Fuji broadcaster ready (${demoStatus.demoBalanceAvax} Fuji AVAX available)`
                : "Verified Fuji P-Chain dry-run + Core Wallet signing"}
            </span>
            <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
              {demoStatus.configured && demoStatus.demoPChainAddress
                ? `Demo P-Chain key: ${demoStatus.demoPChainAddress} (capped at ${demoStatus.maxPerValidatorAvax} AVAX/node, max ${demoStatus.maxBatchCount} nodes).`
                : `Live Fuji validators (${source}, ${fetchedAtIso.slice(0, 16).replace("T", " ")} UTC). Connect Core Wallet in Fuji mode to broadcast directly, or inspect live P-Chain payloads below.`}
            </p>
          </div>
        </div>
        <Link
          href="/proof"
          className="shrink-0 font-mono text-[12px] text-[var(--ink)] underline underline-offset-4"
        >
          View mainnet census
        </Link>
      </div>

      {/* Step 1: Pick a live Fuji L1 */}
      <div className="card-paper mt-6 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <label htmlFor="fuji-fleet" className="eyebrow block text-[var(--ink-faint)]">
              1. Live Fuji Avalanche L1
            </label>
            <select
              id="fuji-fleet"
              value={selectedSubnetId}
              onChange={(e) => selectFleet(e.target.value)}
              className="mt-2 h-10 w-full rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] px-3 font-mono text-[13px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            >
              {candidateFleets.map((f) => (
                <option key={f.subnetId} value={f.subnetId}>
                  {f.name} ({f.activeValidators} active · min {f.minActiveAvax !== null ? `${formatAvax(f.minActiveAvax)} AVAX` : "0"})
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-44">
            <label htmlFor="fuji-amt" className="eyebrow block text-[var(--ink-faint)]">
              2. Top-up per node (AVAX)
            </label>
            <input
              id="fuji-amt"
              type="number"
              step="0.005"
              min="0.001"
              max="0.05"
              value={amountPerNode}
              onChange={(e) => setAmountPerNode(e.target.value)}
              className="mt-2 h-10 w-full rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] px-3 font-mono text-[13px] text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>
        </div>

        {/* Validator checkboxes */}
        {activeFleet && (
          <div className="mt-5">
            <div className="eyebrow text-[var(--ink-faint)]">
              3. Pick up to 3 validators on {activeFleet.name} ({selectedIds.length}/3 selected)
            </div>
            <div className="mt-2.5 divide-y divide-[var(--hairline)] overflow-hidden rounded-[14px] border border-[var(--hairline)]">
              {activeFleet.validators.slice(0, 8).map((v) => {
                const checked = selectedIds.includes(v.validationId);
                return (
                  <label
                    key={v.validationId}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 transition-colors ${
                      checked ? "bg-[var(--accent-soft)]/70" : "bg-[var(--surface)] hover:bg-[var(--ground)]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleValidator(v.validationId)}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                      <div className="min-w-0 font-mono">
                        <div className="truncate text-[12px] text-[var(--ink)]">{v.nodeId}</div>
                        <div className="truncate text-[11px] text-[var(--ink-faint)]">
                          validationId: {v.validationId}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[12px] tabular-nums">
                      <div className={v.remainingAvax < 1 ? "text-[var(--accent)]" : "text-[var(--ink)]"}>
                        {formatAvax(v.remainingAvax)} AVAX
                      </div>
                      <div className="text-[11px] text-[var(--ink-faint)]">
                        {formatRunway(v.daysRemaining)}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-[12px] border border-[#f3c6c1] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]">
            {error}
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={running || selectedItems.length === 0}
            onClick={runServerSandbox}
            className="btn-tactile inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {demoStatus.configured && demoStatus.demoBalanceAvax >= 0.05
              ? `Broadcast ${selectedItems.length} Fuji P-Chain tx(s)`
              : `Verify ${selectedItems.length} Fuji P-Chain tx(s) (no wallet)`}
          </button>

          <button
            type="button"
            disabled={running || selectedItems.length === 0}
            onClick={runWithCoreWallet}
            className="btn-tactile inline-flex items-center gap-2 rounded-full border border-[var(--ink)] bg-[var(--surface)] px-5 py-2.5 text-[14px] font-medium text-[var(--ink)] hover:bg-[var(--ground-alt)] disabled:opacity-45"
          >
            <Wallet className="h-4 w-4" />
            {hasCoreWallet() ? "Sign live with Core Wallet (Fuji)" : "Connect Core Wallet (Fuji)"}
          </button>
        </div>
      </div>

      {/* Results panel */}
      {results.length > 0 && (
        <div className="card-paper animate-row-in mt-6 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="eyebrow text-[var(--ink-faint)]">
              Fuji P-Chain execution output (
              {results[0]?.mode === "live_broadcast"
                ? "Live broadcast"
                : results[0]?.feeStateLive
                  ? "Verified against live Fuji fee state"
                  : "Offline payload preview"}
              )
            </div>
            {feeState && (
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                Fuji P-Chain fee price: {feeState.price} · capacity: {feeState.capacity}
              </span>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {results.map((r) => (
              <div
                key={r.validationId}
                className="rounded-[14px] border border-[var(--hairline)] bg-[var(--ground)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[13px] font-medium text-[var(--ink)]">
                    {r.nodeId} · +{r.balanceInAvax.toFixed(4)} AVAX
                  </div>
                  {r.txHash && r.explorerUrl ? (
                    <a
                      href={r.explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ok)] underline"
                    >
                      tx {r.txHash.slice(0, 12)}... <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--warn)]">
                      {r.feeStateLive ? "Verified dry-run" : "Offline preview"}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[12px] text-[var(--ink-muted)]">{r.note}</p>
                {r.pChainContext && (
                  <pre className="dark-scroll mt-2.5 overflow-x-auto rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 font-mono text-[11px] text-[var(--ink-muted)]">
{JSON.stringify(
  {
    method: "pChain.prepareIncreaseL1ValidatorBalanceTxn",
    validationId: r.validationId,
    balanceInNanoAvax: r.balanceInNanoAvax,
    networkId: r.pChainContext.networkId,
    blockchainId: r.pChainContext.blockchainId,
    fujiFeePrice: r.pChainContext.currentFeePrice,
  },
  null,
  2,
)}
                  </pre>
                )}
                <div className="dark-scroll mt-2.5 flex items-center justify-between gap-2 rounded-[10px] bg-[var(--dark-panel)] px-3 py-2 font-mono text-[11px] text-[#e6e8ec]">
                  <code className="dark-scroll overflow-x-auto whitespace-nowrap">{r.cliCommand}</code>
                  <button
                    type="button"
                    onClick={() => copyCmd(r.validationId, r.cliCommand)}
                    className="shrink-0 text-[#a7adb7] hover:text-white"
                    aria-label="Copy CLI command"
                  >
                    {copiedId === r.validationId ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {coreProgress.length > 0 && (
        <div className="card-paper mt-6 p-5">
          <div className="eyebrow text-[var(--ink-faint)]">Core Wallet Fuji P-Chain transactions</div>
          <div className="mt-3 space-y-2 font-mono text-[12px]">
            {coreProgress.map((p) => (
              <div
                key={p.validationId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] px-3.5 py-2.5"
              >
                <span>
                  {p.nodeId} (+{p.balanceInAvax.toFixed(4)} AVAX)
                </span>
                {p.txHash ? (
                  <a
                    href={explorerPChainTxUrl(p.txHash, "fuji")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--ok)] underline"
                  >
                    {p.status} · {p.txHash.slice(0, 12)}... <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className={p.status === "failed" ? "text-[var(--danger)]" : "text-[var(--ink-muted)]"}>
                    {p.status}
                    {p.error ? `: ${p.error}` : ""}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
