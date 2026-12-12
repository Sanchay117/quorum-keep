"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import type { FleetTotals } from "./FleetExplorer";

interface ProofLiveCardProps {
  initialSource: "live" | "snapshot";
  initialFetchedAtIso: string;
  initialTotals: FleetTotals;
}

export function ProofLiveCard({
  initialSource,
  initialFetchedAtIso,
  initialTotals,
}: ProofLiveCardProps) {
  const [source, setSource] = useState(initialSource);
  const [fetchedAtIso, setFetchedAtIso] = useState(initialFetchedAtIso);
  const [totals, setTotals] = useState(initialTotals);
  const [loading, setLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  async function recheckLive() {
    setLoading(true);
    setStatusNote(null);
    try {
      const res = await fetch("/api/fleets?network=mainnet&refresh=1");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Live query failed");
      setSource(data.source);
      setFetchedAtIso(data.fetchedAtIso);
      setTotals(data.totals);
      setStatusNote(
        data.source === "live"
          ? "Live Glacier read succeeded."
          : "Glacier API unreachable from this host; showing verified Dec 12 snapshot.",
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Could not reach Glacier API.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-paper border-[var(--ink)]/20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`eyebrow ${source === "live" ? "text-[var(--ok)]" : "text-[var(--warn)]"}`}>
          {source === "live" ? "Live Glacier Read" : "Snapshot Fallback"} ·{" "}
          {fetchedAtIso.slice(0, 16).replace("T", " ")} UTC
        </span>
        <button
          type="button"
          disabled={loading}
          onClick={recheckLive}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--ground)] px-2.5 py-1 font-mono text-[11px] text-[var(--ink)] hover:bg-[var(--ground-alt)] disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Re-query live
        </button>
      </div>

      {statusNote && (
        <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">{statusNote}</p>
      )}

      <dl className="mt-4 space-y-2.5 font-mono text-[13px] tabular-nums">
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">Unique mainnet L1s</dt>
          <dd className="font-medium text-[var(--ink)]">{totals.uniqueL1s}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">Total ACP-77 validators</dt>
          <dd className="font-medium text-[var(--ink)]">{totals.totalValidators.toLocaleString()}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">Inactive at 0 AVAX</dt>
          <dd className="font-medium text-[var(--ink)]">
            {totals.deadValidators.toLocaleString()} (
            {Math.round((totals.deadValidators / Math.max(1, totals.totalValidators)) * 100)}%)
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">Live nodes &lt; 1.0 AVAX (&lt;22d)</dt>
          <dd className="font-medium text-[var(--accent)]">
            {totals.lowLt1Avax} of {totals.activeValidators} (
            {Math.round((totals.lowLt1Avax / Math.max(1, totals.activeValidators)) * 100)}%)
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">Live L1s with &lt;1 AVAX nodes</dt>
          <dd className="font-medium text-[var(--ink)]">{totals.l1sWithLowNodes}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[var(--ink-muted)]">L1s partially dead / below 67%</dt>
          <dd className="font-medium text-[var(--danger)]">{totals.l1sBelowQuorum}</dd>
        </div>
      </dl>
    </div>
  );
}
