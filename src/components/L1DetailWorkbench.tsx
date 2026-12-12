"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Play,
  Terminal,
  Wallet,
} from "lucide-react";
import {
  buildL1FleetSummary,
  buildRefillPlan,
  formatAvax,
  formatRunway,
  formatUsd,
  type L1ValidatorRaw,
  type NetworkId,
} from "@/lib/acp77";
import { explorerPChainTxUrl, explorerSubnetUrl } from "@/lib/avalanche";
import {
  connectCoreWallet,
  hasCoreWallet,
  runCoreBatchTopUp,
  type BatchTxProgress,
} from "@/lib/core-wallet";
import { QuorumSurvivalChart } from "./QuorumSurvivalChart";
import { AnimatedNumber } from "./AnimatedNumber";

interface L1DetailWorkbenchProps {
  subnetId: string;
  l1Name: string;
  network: NetworkId;
  source: "live" | "snapshot";
  fetchedAtIso: string;
  avaxUsdPrice: number;
  rawValidators: L1ValidatorRaw[];
}

export function L1DetailWorkbench({
  subnetId,
  l1Name,
  network,
  source,
  fetchedAtIso,
  avaxUsdPrice,
  rawValidators,
}: L1DetailWorkbenchProps) {
  const [triggerBelowDays, setTriggerBelowDays] = useState(30);
  const [targetRunwayDays, setTargetRunwayDays] = useState(60);
  const [feeMultiplier, setFeeMultiplier] = useState(1);
  const [includeDead, setIncludeDead] = useState(false);
  const [outputTab, setOutputTab] = useState<"core" | "cli" | "json">("core");
  const [copied, setCopied] = useState<string | null>(null);

  const [walletInfo, setWalletInfo] = useState<{ evmAddress: string; pChainAddress: string } | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchTxProgress[]>([]);
  const [runningBatch, setRunningBatch] = useState(false);

  const nowMs = useMemo(() => Date.parse(fetchedAtIso) || Date.now(), [fetchedAtIso]);

  const fleet = useMemo(
    () => buildL1FleetSummary(subnetId, l1Name, network, rawValidators, feeMultiplier, nowMs),
    [subnetId, l1Name, network, rawValidators, feeMultiplier, nowMs],
  );

  const plan = useMemo(
    () =>
      buildRefillPlan(fleet, rawValidators, {
        triggerBelowDays,
        targetRunwayDays,
        feeMultiplier,
        includeDead,
        avaxUsdPrice,
        nowMs,
      }),
    [fleet, rawValidators, triggerBelowDays, targetRunwayDays, feeMultiplier, includeDead, avaxUsdPrice, nowMs],
  );

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      // ignore
    }
  }

  function downloadFile(filename: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadCsvAudit() {
    const header = [
      "nodeId",
      "validationId",
      "weight",
      "weightSharePct",
      "remainingAvax",
      "daysRemaining",
      "status",
      "depletesAtIso",
    ].join(",");
    const rows = fleet.validators.map((v) =>
      [
        v.nodeId,
        v.validationId,
        v.weight,
        v.weightSharePct,
        v.remainingAvax.toFixed(6),
        v.daysRemaining.toFixed(2),
        v.status,
        v.depletesAtIso ?? "",
      ].join(","),
    );
    downloadFile(`${l1Name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-runway-audit.csv`, [header, ...rows].join("\n"), "text/csv");
  }

  async function handleConnectCore() {
    setWalletError(null);
    try {
      const info = await connectCoreWallet(network);
      setWalletInfo(info);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Could not connect Core Wallet");
    }
  }

  async function handleRunCoreBatch() {
    if (plan.items.length === 0) return;
    setWalletError(null);
    setRunningBatch(true);
    try {
      if (!walletInfo) {
        const info = await connectCoreWallet(network);
        setWalletInfo(info);
      }
      await runCoreBatchTopUp(
        network,
        plan.items.map((it) => ({
          validationId: it.validationId,
          nodeId: it.nodeId,
          balanceInAvax: it.topUpAvax,
        })),
        (next) => setBatchProgress(next),
      );
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Batch execution failed");
    } finally {
      setRunningBatch(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All Avalanche L1s
        </Link>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
          <span className="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-1 uppercase">
            {network} · {source}
          </span>
          <a
            href={explorerSubnetUrl(subnetId, network)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-1 hover:border-[var(--ink)] hover:text-[var(--ink)]"
          >
            P-Chain Explorer <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Header */}
      <div className="animate-rise mt-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="eyebrow text-[var(--ink-faint)]">ACP-77 L1 fleet workbench</div>
          <h1 className="heading-display mt-1 text-[34px] text-[var(--ink)] sm:text-[44px]">
            {fleet.name}
          </h1>
          <p className="mt-1.5 break-all font-mono text-[12px] text-[var(--ink-muted)]">
            Subnet ID: {subnetId}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-0.5">
            {[1, 2, 5].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFeeMultiplier(m)}
                className={`rounded-full px-3 py-1.5 font-mono text-[11px] transition-colors ${
                  feeMultiplier === m
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {m}x fee ({(1.33 * m).toFixed(2)} AVAX/mo)
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={downloadCsvAudit}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-1.5 font-mono text-[12px] text-[var(--ink)] hover:bg-[var(--ground-alt)]"
          >
            <Download className="h-3.5 w-3.5" /> CSV audit
          </button>
        </div>
      </div>

      {/* Key Fleet Metrics */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-paper p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Active consensus weight</div>
          <div
            className={`mt-1 font-mono text-[24px] font-medium tabular-nums ${
              fleet.quorum.activeWeightPctNow < 67 ? "text-[var(--danger)]" : "text-[var(--ink)]"
            }`}
          >
            <AnimatedNumber value={fleet.quorum.activeWeightPctNow} decimals={2} suffix="%" />
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {fleet.activeValidators} active / {fleet.deadValidators} dead (of {fleet.totalValidators})
          </div>
        </div>

        <div className="card-paper p-4">
          <div className="eyebrow text-[var(--ink-faint)]">67% quorum loss in</div>
          <div
            className={`mt-1 font-mono text-[24px] font-medium tabular-nums ${
              (fleet.quorum.quorumLossDays ?? 999) < 30 ? "text-[var(--accent)]" : "text-[var(--ok)]"
            }`}
          >
            {fleet.quorum.state === "below_quorum"
              ? "Below now"
              : fleet.quorum.state === "already_dead"
                ? "Inactive"
                : formatRunway(fleet.quorum.quorumLossDays)}
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            First node drops in {formatRunway(fleet.quorum.firstDropDays)}
          </div>
        </div>

        <div className="card-paper p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Lowest active balance</div>
          <div
            className={`mt-1 font-mono text-[24px] font-medium tabular-nums ${
              fleet.minActiveAvax !== null && fleet.minActiveAvax < 1
                ? "text-[var(--accent)]"
                : "text-[var(--ink)]"
            }`}
          >
            {fleet.minActiveAvax !== null ? `${formatAvax(fleet.minActiveAvax)} AVAX` : "0 AVAX"}
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {fleet.lowValidatorsLt1Avax} active node{fleet.lowValidatorsLt1Avax === 1 ? "" : "s"} under 1 AVAX
          </div>
        </div>

        <div className="card-paper p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Planned batch refill</div>
          <div className="mt-1 font-mono text-[24px] font-medium tabular-nums text-[var(--ink)]">
            <AnimatedNumber
              value={plan.totalAvax}
              decimals={plan.totalAvax >= 100 ? 1 : 2}
              suffix=" AVAX"
            />
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {plan.items.length} node{plan.items.length === 1 ? "" : "s"} ·{" "}
            <AnimatedNumber value={plan.totalUsd} decimals={plan.totalUsd >= 100 ? 0 : 2} prefix="$" />{" "}
            (@ ${avaxUsdPrice.toFixed(2)})
          </div>
        </div>
      </div>

      {/* Survival Curve + Interactive Refill Planner */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <QuorumSurvivalChart
            before={plan.beforeQuorum}
            after={plan.afterQuorum}
            totalValidators={fleet.totalValidators}
          />

          {/* Before / After summary strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="card-subtle p-4">
              <div className="eyebrow text-[var(--accent)]">Without batch top-up</div>
              <div className="mt-1 font-mono text-[18px] font-medium text-[var(--ink)]">
                Quorum loss: {plan.beforeQuorum.state === "below_quorum" ? "Already below 67%" : formatRunway(plan.beforeQuorum.quorumLossDays)}
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                {plan.beforeQuorum.quorumBreakerNodeId
                  ? `Breaker node: ${plan.beforeQuorum.quorumBreakerNodeId.slice(0, 22)}...`
                  : "No active quorum remaining."}
              </p>
            </div>
            <div className="card-subtle p-4">
              <div className="eyebrow text-[var(--ok)]">After planned refill</div>
              <div className="mt-1 font-mono text-[18px] font-medium text-[var(--ink)]">
                Quorum loss: {plan.afterQuorum.state === "below_quorum" ? "Enable dead revival" : formatRunway(plan.afterQuorum.quorumLossDays)}
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                {plan.quorumDaysGained !== null && plan.quorumDaysGained > 0
                  ? `+${plan.quorumDaysGained.toFixed(1)} days of quorum runway added across ${plan.items.length} node(s).`
                  : "Adjust trigger/target sliders to fund more validators."}
              </p>
            </div>
          </div>
        </div>

        {/* Batch Planner Control Card */}
        <div className="card-paper p-5 lg:col-span-5">
          <div className="eyebrow text-[var(--ink-faint)]">Permissionless refill policy</div>
          <h2 className="heading-section mt-1 text-[20px] text-[var(--ink)]">
            Build one batch for the whole fleet
          </h2>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex items-center justify-between text-[13px]">
                <label htmlFor="trigger-days" className="text-[var(--ink-muted)]">
                  Refill any node below
                </label>
                <span className="rounded-full bg-[var(--ground)] px-2.5 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[var(--ink)]">
                  {triggerBelowDays} days
                </span>
              </div>
              <input
                id="trigger-days"
                type="range"
                min={7}
                max={90}
                step={1}
                value={triggerBelowDays}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setTriggerBelowDays(next);
                  if (targetRunwayDays < next) setTargetRunwayDays(next + 15);
                }}
                className="qk-range mt-2 w-full"
                style={{
                  background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${((triggerBelowDays - 7) / (90 - 7)) * 100}%, var(--ground-alt) ${((triggerBelowDays - 7) / (90 - 7)) * 100}%, var(--ground-alt) 100%)`,
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[13px]">
                <label htmlFor="target-days" className="text-[var(--ink-muted)]">
                  Top each selected node up to
                </label>
                <span className="rounded-full bg-[var(--ground)] px-2.5 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[var(--ink)]">
                  {targetRunwayDays} days
                </span>
              </div>
              <input
                id="target-days"
                type="range"
                min={Math.max(14, triggerBelowDays)}
                max={180}
                step={5}
                value={targetRunwayDays}
                onChange={(e) => setTargetRunwayDays(Number(e.target.value))}
                className="qk-range mt-2 w-full"
                style={{
                  background: `linear-gradient(to right, var(--ok) 0%, var(--ok) ${((targetRunwayDays - Math.max(14, triggerBelowDays)) / Math.max(1, 180 - Math.max(14, triggerBelowDays))) * 100}%, var(--ground-alt) ${((targetRunwayDays - Math.max(14, triggerBelowDays)) / Math.max(1, 180 - Math.max(14, triggerBelowDays))) * 100}%, var(--ground-alt) 100%)`,
                }}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] px-3.5 py-2.5 text-[13px] transition-colors hover:border-[var(--hairline-strong)]">
              <span>Include inactive 0-AVAX nodes ({fleet.deadValidators})</span>
              <input
                type="checkbox"
                checked={includeDead}
                onChange={(e) => setIncludeDead(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </div>

          {/* Execution mode tabs */}
          <div className="mt-5 flex rounded-full border border-[var(--hairline)] bg-[var(--ground)] p-0.5 font-mono text-[11px]">
            {(
              [
                { id: "core", label: "Core Wallet" },
                { id: "cli", label: "platform-cli" },
                { id: "json", label: "SDK JSON" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setOutputTab(t.id)}
                className={`flex-1 rounded-full py-1.5 transition-colors ${
                  outputTab === t.id
                    ? "bg-[var(--dark-panel)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {outputTab === "core" && (
            <div className="mt-4 space-y-3">
              <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">
                Any P-Chain wallet can execute <code className="font-mono text-[12px] text-[var(--ink)]">IncreaseL1ValidatorBalanceTx</code> without validator keys. Connect Core Wallet to sign {plan.items.length} transaction{plan.items.length === 1 ? "" : "s"} in sequence with live confirmation tracking.
              </p>

              {walletError && (
                <div className="rounded-[12px] border border-[#f3c6c1] bg-[var(--danger-soft)] p-3 text-[12px] text-[var(--danger)]">
                  {walletError}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {!walletInfo ? (
                  <button
                    type="button"
                    onClick={handleConnectCore}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--ink)] bg-[var(--surface)] px-4 py-2.5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--ground-alt)]"
                  >
                    <Wallet className="h-4 w-4" />
                    {hasCoreWallet() ? "Connect Core Wallet" : "Core Wallet not detected"}
                  </button>
                ) : (
                  <div className="w-full rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] px-3 py-2 font-mono text-[11px] text-[var(--ink-muted)]">
                    Connected: {walletInfo.evmAddress.slice(0, 8)}...{walletInfo.evmAddress.slice(-6)}
                  </div>
                )}

                <button
                  type="button"
                  disabled={runningBatch || plan.items.length === 0}
                  onClick={handleRunCoreBatch}
                  className="btn-tactile inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45"
                >
                  {runningBatch ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Running batch...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Refill {plan.items.length} node{plan.items.length === 1 ? "" : "s"} ({formatAvax(plan.totalAvax)} AVAX)
                    </>
                  )}
                </button>
              </div>

              {network === "mainnet" && (
                <p className="text-[12px] text-[var(--ink-faint)]">
                  Want to test without spending mainnet AVAX?{" "}
                  <Link href="/try" className="text-[var(--ink)] underline underline-offset-4">
                    Open the zero-wallet Fuji sandbox
                  </Link>
                  .
                </p>
              )}

              {batchProgress.length > 0 && (
                <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-[12px] border border-[var(--hairline)] bg-[var(--ground)] p-2.5 font-mono text-[11px]">
                  {batchProgress.map((p) => (
                    <div key={p.validationId} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[var(--ink)]">{p.nodeId.slice(0, 20)}...</span>
                      <span className="shrink-0">
                        {p.status === "committed" && p.txHash ? (
                          <a
                            href={explorerPChainTxUrl(p.txHash, network)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--ok)] underline"
                          >
                            Committed
                          </a>
                        ) : p.status === "failed" ? (
                          <span className="text-[var(--danger)]" title={p.error}>
                            Failed
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">{p.status}</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {outputTab === "cli" && (
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
                  <Terminal className="h-3.5 w-3.5" /> Executable platform-cli batch script
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText("cli", plan.bashScript)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] px-2.5 py-1 font-mono text-[11px] hover:bg-[var(--ground-alt)]"
                  >
                    {copied === "cli" ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                    {copied === "cli" ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        `refill-${l1Name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${network}.sh`,
                        plan.bashScript,
                        "text/x-shellscript",
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] px-2.5 py-1 font-mono text-[11px] hover:bg-[var(--ground-alt)]"
                  >
                    <Download className="h-3 w-3" /> .sh
                  </button>
                </div>
              </div>
              <pre className="dark-scroll max-h-56 overflow-auto rounded-[12px] bg-[var(--dark-panel)] p-3 font-mono text-[11px] leading-relaxed text-[#e6e8ec]">
                {plan.items.length > 0
                  ? plan.bashScript
                  : "# All active validators already exceed your trigger runway."}
              </pre>
            </div>
          )}

          {outputTab === "json" && (
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  @avalanche-sdk/client batch payload
                </span>
                <button
                  type="button"
                  onClick={() => copyText("json", plan.sdkPayloadJson)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] px-2.5 py-1 font-mono text-[11px] hover:bg-[var(--ground-alt)]"
                >
                  {copied === "json" ? <Check className="h-3 w-3 text-[var(--ok)]" /> : <Copy className="h-3 w-3" />}
                  {copied === "json" ? "Copied" : "Copy JSON"}
                </button>
              </div>
              <pre className="dark-scroll max-h-56 overflow-auto rounded-[12px] bg-[var(--dark-panel)] p-3 font-mono text-[11px] leading-relaxed text-[#e6e8ec]">
                {plan.sdkPayloadJson}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Validator Ledger Table */}
      <div className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="eyebrow text-[var(--ink-faint)]">Per-validator P-Chain balances</div>
            <h2 className="heading-section mt-1 text-[22px] text-[var(--ink)]">
              All {fleet.totalValidators} validator{fleet.totalValidators === 1 ? "" : "s"} on {fleet.name}
            </h2>
          </div>
          <span className="font-mono text-[12px] text-[var(--ink-muted)]">
            Sorted by lowest positive balance first
          </span>
        </div>

        <div className="card-paper mt-3 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--ground-alt)]/60">
                  <th className="eyebrow px-4 py-3 text-[var(--ink-faint)]">NodeID / ValidationID</th>
                  <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Weight</th>
                  <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Balance</th>
                  <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Runway</th>
                  <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Planned Top-Up</th>
                  <th className="eyebrow px-4 py-3 text-right text-[var(--ink-faint)]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)] font-mono text-[12px] tabular-nums">
                {fleet.validators.slice(0, 150).map((v) => {
                  const planned = plan.items.find((it) => it.validationId === v.validationId);
                  return (
                    <tr key={v.validationId} className="hover:bg-[var(--ground)]/70">
                      <td className="px-4 py-3">
                        <div className="text-[var(--ink)]">{v.nodeId}</div>
                        <div className="text-[11px] text-[var(--ink-faint)]">
                          val: {v.validationId.slice(0, 16)}...{v.validationId.slice(-6)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-[var(--ink-muted)]">
                        {v.weight.toLocaleString()} ({v.weightSharePct}%)
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={
                            v.remainingAvax === 0
                              ? "text-[var(--ink-faint)]"
                              : v.remainingAvax < 1
                                ? "text-[var(--accent)]"
                                : "text-[var(--ink)]"
                          }
                        >
                          {formatAvax(v.remainingAvax)} AVAX
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-[var(--ink-muted)]">
                        {formatRunway(v.daysRemaining)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {planned ? (
                          <span className="text-[var(--ok)]">
                            +{planned.topUpAvax.toFixed(4)} AVAX
                          </span>
                        ) : (
                          <span className="text-[var(--ink-faint)]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] uppercase ${
                            v.status === "dead"
                              ? "bg-[var(--ground-alt)] text-[var(--ink-faint)]"
                              : v.status === "critical"
                                ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                : v.status === "low"
                                  ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                                  : "bg-[var(--ok-soft)] text-[var(--ok)]"
                          }`}
                        >
                          {v.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {fleet.validators.length > 150 && (
            <div className="border-t border-[var(--hairline)] bg-[var(--ground-alt)] px-4 py-3 text-center font-mono text-[12px] text-[var(--ink-muted)]">
              Showing first 150 of {fleet.validators.length} validators. Download the CSV audit above for all rows.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
