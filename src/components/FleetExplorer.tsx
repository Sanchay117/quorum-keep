"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { RefreshCw, Search, ArrowRight, AlertTriangle, CheckCircle2, Skull } from "lucide-react";
import {
  formatAvax,
  formatRunway,
  type FleetHealthState,
  type NetworkId,
} from "@/lib/acp77";
import { AnimatedNumber } from "./AnimatedNumber";

export interface FleetRow {
  subnetId: string;
  name: string;
  network: NetworkId;
  totalValidators: number;
  activeValidators: number;
  deadValidators: number;
  lowValidatorsLt1Avax: number;
  criticalValidatorsLt7d: number;
  totalRemainingAvax: number;
  minActiveAvax: number | null;
  minActiveDays: number | null;
  quorum: {
    activeWeightPctNow: number;
    state: FleetHealthState;
    quorumLossDays: number | null;
    firstDropDays: number | null;
  };
}

export interface FleetTotals {
  uniqueL1s: number;
  totalValidators: number;
  activeValidators: number;
  deadValidators: number;
  lowLt1Avax: number;
  criticalLt7d: number;
  l1sBelowQuorum: number;
  l1sCriticalLt7d: number;
  l1sWarningLt30d: number;
  l1sAllDead: number;
  l1sWithLowNodes: number;
  totalRemainingAvax: number;
}

interface FleetExplorerProps {
  initialNetwork: NetworkId;
  initialSource: "live" | "snapshot";
  initialFetchedAtIso: string;
  initialAvaxUsdPrice: number;
  initialTotals: FleetTotals;
  initialFleets: FleetRow[];
}

type FilterMode = "at_risk" | "active" | "all" | "dead";

function statusPill(state: FleetHealthState, lowCount: number) {
  if (state === "below_quorum") {
    return {
      label: "Below 67% quorum",
      className: "bg-[var(--danger-soft)] text-[var(--danger)] border-[#f3c6c1]",
    };
  }
  if (state === "critical_lt_7d") {
    return {
      label: "Quorum < 7d",
      className: "bg-[var(--danger-soft)] text-[var(--danger)] border-[#f3c6c1]",
    };
  }
  if (state === "warning_lt_30d" || lowCount > 0) {
    return {
      label: state === "warning_lt_30d" ? "Quorum < 30d" : `${lowCount} node${lowCount === 1 ? "" : "s"} < 1 AVAX`,
      className: "bg-[var(--warn-soft)] text-[var(--warn)] border-[#efd7ac]",
    };
  }
  if (state === "already_dead") {
    return {
      label: "Inactive (0 AVAX)",
      className: "bg-[var(--ground-alt)] text-[var(--ink-muted)] border-[var(--hairline)]",
    };
  }
  return {
    label: "Funded >= 30d",
    className: "bg-[var(--ok-soft)] text-[var(--ok)] border-[#bfe3ce]",
  };
}

export function FleetExplorer({
  initialNetwork,
  initialSource,
  initialFetchedAtIso,
  initialAvaxUsdPrice,
  initialTotals,
  initialFleets,
}: FleetExplorerProps) {
  const [network, setNetwork] = useState<NetworkId>(initialNetwork);
  const [source, setSource] = useState<"live" | "snapshot">(initialSource);
  const [fetchedAtIso, setFetchedAtIso] = useState(initialFetchedAtIso);
  const [avaxUsdPrice, setAvaxUsdPrice] = useState(initialAvaxUsdPrice);
  const [totals, setTotals] = useState<FleetTotals>(initialTotals);
  const [fleets, setFleets] = useState<FleetRow[]>(initialFleets);
  const [feeMultiplier, setFeeMultiplier] = useState<number>(1);
  const [filter, setFilter] = useState<FilterMode>("at_risk");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadNetwork(nextNet: NetworkId, nextMult: number, forceRefresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/fleets?network=${nextNet}&feeMultiplier=${nextMult}${forceRefresh ? "&refresh=1" : ""}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load fleets");
      setNetwork(data.network);
      setSource(data.source);
      setFetchedAtIso(data.fetchedAtIso);
      setAvaxUsdPrice(data.avaxUsdPrice);
      setTotals(data.totals);
      setFleets(data.fleets);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load fleet data");
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return fleets.filter((f) => {
      if (filter === "at_risk") {
        const risky =
          f.quorum.state === "below_quorum" ||
          f.quorum.state === "critical_lt_7d" ||
          f.quorum.state === "warning_lt_30d" ||
          f.lowValidatorsLt1Avax > 0;
        if (!risky) return false;
      } else if (filter === "active") {
        if (f.activeValidators === 0) return false;
      } else if (filter === "dead") {
        if (f.activeValidators > 0) return false;
      }
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.subnetId.toLowerCase().includes(q);
    });
  }, [fleets, filter, query]);

  const atRiskCount = useMemo(
    () =>
      fleets.filter(
        (f) =>
          f.quorum.state === "below_quorum" ||
          f.quorum.state === "critical_lt_7d" ||
          f.quorum.state === "warning_lt_30d" ||
          f.lowValidatorsLt1Avax > 0,
      ).length,
    [fleets],
  );

  const fetchedLabel = useMemo(() => {
    const d = new Date(fetchedAtIso);
    if (Number.isNaN(d.getTime())) return fetchedAtIso;
    return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
  }, [fetchedAtIso]);

  return (
    <section id="fleets" className="scroll-mt-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="eyebrow text-[var(--ink-faint)]">Live ACP-77 fleet registry</div>
          <h2 className="heading-section mt-1 text-[28px] text-[var(--ink)] sm:text-[34px]">
            Inspect any Avalanche L1 runway
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-0.5">
            {(["mainnet", "fuji"] as const).map((net) => (
              <button
                key={net}
                type="button"
                disabled={loading}
                onClick={() => loadNetwork(net, feeMultiplier, false)}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[12px] uppercase tracking-[0.06em] transition-colors ${
                  network === net
                    ? "bg-[var(--dark-panel)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {net}
              </button>
            ))}
          </div>

          <div
            className="inline-flex items-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] p-0.5"
            title="Stress-test continuous P-Chain fee rate"
          >
            {[1, 2, 5].map((m) => (
              <button
                key={m}
                type="button"
                disabled={loading}
                onClick={() => {
                  setFeeMultiplier(m);
                  loadNetwork(network, m, false);
                }}
                className={`rounded-full px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
                  feeMultiplier === m
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {m}x fee
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loadNetwork(network, feeMultiplier, true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[12px] text-[var(--ink)] transition-colors hover:bg-[var(--ground-alt)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Live telemetry bar */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-subtle p-4">
          <div className="eyebrow text-[var(--ink-faint)]">L1s tracked ({network})</div>
          <div className="mt-1 font-mono text-[24px] font-medium tabular-nums text-[var(--ink)]">
            <AnimatedNumber value={totals.uniqueL1s} />
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {totals.activeValidators.toLocaleString()} live / {totals.deadValidators.toLocaleString()} inactive nodes
          </div>
        </div>

        <div className="card-subtle p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Live nodes &lt; 1 AVAX</div>
          <div className="mt-1 font-mono text-[24px] font-medium tabular-nums text-[var(--accent)]">
            <AnimatedNumber value={totals.lowLt1Avax} />
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            Across {totals.l1sWithLowNodes} live L1{totals.l1sWithLowNodes === 1 ? "" : "s"} ({totals.criticalLt7d} under 7d)
          </div>
        </div>

        <div className="card-subtle p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Quorum alert (&lt; 30d)</div>
          <div className="mt-1 font-mono text-[24px] font-medium tabular-nums text-[var(--ink)]">
            <AnimatedNumber
              value={totals.l1sBelowQuorum + totals.l1sCriticalLt7d + totals.l1sWarningLt30d}
            />
          </div>
          <div className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {totals.l1sBelowQuorum} below 67% today · {totals.l1sAllDead} fully inactive
          </div>
        </div>

        <div className="card-subtle p-4">
          <div className="eyebrow text-[var(--ink-faint)]">Data source</div>
          <div className="mt-1 flex items-center gap-2 font-mono text-[14px] font-medium text-[var(--ink)]">
            <span
              className={`h-2 w-2 rounded-full ${
                source === "live" ? "dot-live bg-[var(--ok)]" : "bg-[var(--warn)]"
              }`}
            />
            {source === "live" ? "Live Glacier + P-Chain" : "Verified snapshot"}
          </div>
          <div className="mt-1 font-mono text-[11px] text-[var(--ink-muted)]">
            {fetchedLabel} · AVAX ${avaxUsdPrice.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filter pills & search */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "at_risk", label: `Needs attention (${atRiskCount})` },
              { id: "active", label: `Active L1s (${fleets.filter((f) => f.activeValidators > 0).length})` },
              { id: "all", label: `All (${fleets.length})` },
              { id: "dead", label: `Inactive (${fleets.filter((f) => f.activeValidators === 0).length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                filter === tab.id
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-faint)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search L1 name or subnetId..."
            className="h-9 w-full rounded-full border border-[var(--hairline)] bg-[var(--surface)] pl-9 pr-3 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink)] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-[14px] border border-[#f3c6c1] bg-[var(--danger-soft)] px-4 py-3 text-[13px] text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* Fleet table (desktop) + stacked cards (mobile) */}
      <div className="card-paper relative mt-4 overflow-hidden">
        {loading && (
          <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-[var(--ground-alt)]">
            <div className="animate-loading-bar h-full w-1/3 rounded-full bg-[var(--accent)]" />
          </div>
        )}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--hairline)] bg-[var(--ground-alt)]/60">
                <th className="eyebrow px-5 py-3 text-[var(--ink-faint)]">Avalanche L1</th>
                <th className="eyebrow px-4 py-3 text-[var(--ink-faint)]">Status</th>
                <th className="eyebrow px-4 py-3 text-right text-[var(--ink-faint)]">Validators</th>
                <th className="eyebrow px-4 py-3 text-right text-[var(--ink-faint)]">Min Balance</th>
                <th className="eyebrow px-4 py-3 text-right text-[var(--ink-faint)]">67% Quorum Loss</th>
                <th className="eyebrow px-5 py-3 text-right text-[var(--ink-faint)]">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-[14px] text-[var(--ink-muted)]">
                    No L1s match this filter. Try switching to &ldquo;All&rdquo; or clearing the search.
                  </td>
                </tr>
              ) : (
                filtered.map((fleet, idx) => {
                  const pill = statusPill(fleet.quorum.state, fleet.lowValidatorsLt1Avax);
                  const fundedCount = Math.max(0, fleet.activeValidators - fleet.lowValidatorsLt1Avax);
                  const total = Math.max(1, fleet.totalValidators);
                  const fundedPct = (fundedCount / total) * 100;
                  const lowPct = (fleet.lowValidatorsLt1Avax / total) * 100;

                  return (
                    <tr
                      key={`${filter}-${fleet.subnetId}`}
                      className={`group transition-colors hover:bg-[var(--ground)]/80 ${
                        idx < 14 ? "animate-row-in" : ""
                      }`}
                      style={idx < 14 ? { animationDelay: `${idx * 22}ms` } : undefined}
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[14px] text-[var(--ink)]">{fleet.name}</div>
                        <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                          {fleet.subnetId.slice(0, 14)}...{fleet.subnetId.slice(-6)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${pill.className}`}
                        >
                          {fleet.quorum.state === "below_quorum" ||
                          fleet.quorum.state === "critical_lt_7d" ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : fleet.quorum.state === "already_dead" ? (
                            <Skull className="h-3 w-3" />
                          ) : fleet.quorum.state === "stable" && fleet.lowValidatorsLt1Avax === 0 ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : null}
                          {pill.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[13px] tabular-nums">
                        <div>
                          <span className="text-[var(--ink)]">{fleet.activeValidators}</span>
                          <span className="text-[var(--ink-faint)]">/{fleet.totalValidators}</span>
                        </div>
                        <div
                          className="ml-auto mt-1.5 flex h-1.5 w-20 overflow-hidden rounded-full bg-[#dedbd2]"
                          title={`${fundedCount} funded, ${fleet.lowValidatorsLt1Avax} under 1 AVAX, ${fleet.deadValidators} dead`}
                        >
                          {fundedPct > 0 && (
                            <span
                              className="h-full bg-[var(--ok)] transition-all duration-300"
                              style={{ width: `${fundedPct}%` }}
                            />
                          )}
                          {lowPct > 0 && (
                            <span
                              className="h-full bg-[var(--accent)] transition-all duration-300"
                              style={{ width: `${lowPct}%` }}
                            />
                          )}
                        </div>
                        {fleet.lowValidatorsLt1Avax > 0 && (
                          <div className="mt-0.5 text-[10px] text-[var(--accent)]">
                            {fleet.lowValidatorsLt1Avax} &lt; 1 AVAX
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[13px] tabular-nums">
                        {fleet.minActiveAvax !== null ? (
                          <>
                            <span
                              className={
                                fleet.minActiveAvax < 1 ? "text-[var(--accent)]" : "text-[var(--ink)]"
                              }
                            >
                              {formatAvax(fleet.minActiveAvax)} AVAX
                            </span>
                            <div className="text-[11px] text-[var(--ink-faint)]">
                              {formatRunway(fleet.minActiveDays)}
                            </div>
                          </>
                        ) : (
                          <span className="text-[var(--ink-faint)]">0 AVAX</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-[13px] tabular-nums">
                        {fleet.quorum.state === "already_dead" ? (
                          <span className="text-[var(--ink-faint)]">0% active</span>
                        ) : fleet.quorum.state === "below_quorum" ? (
                          <span className="text-[var(--danger)]">
                            Now ({fleet.quorum.activeWeightPctNow}%)
                          </span>
                        ) : (
                          <span
                            className={
                              (fleet.quorum.quorumLossDays ?? 999) < 30
                                ? "text-[var(--accent)]"
                                : "text-[var(--ink)]"
                            }
                          >
                            {formatRunway(fleet.quorum.quorumLossDays)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/l1/${encodeURIComponent(fleet.subnetId)}?net=${network}`}
                          className="btn-tactile inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink)] group-hover:border-[var(--ink)] hover:bg-[var(--ink)] hover:text-white"
                        >
                          Plan refill
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="divide-y divide-[var(--hairline)] md:hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[14px] text-[var(--ink-muted)]">
              No L1s match this filter.
            </div>
          ) : (
            filtered.map((fleet) => {
              const pill = statusPill(fleet.quorum.state, fleet.lowValidatorsLt1Avax);
              return (
                <Link
                  key={fleet.subnetId}
                  href={`/l1/${encodeURIComponent(fleet.subnetId)}?net=${network}`}
                  className="block p-4 transition-colors hover:bg-[var(--ground)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[15px] text-[var(--ink)]">
                        {fleet.name}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                        {fleet.subnetId.slice(0, 12)}...{fleet.subnetId.slice(-6)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${pill.className}`}
                    >
                      {pill.label}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[12px] tabular-nums">
                    <div>
                      <div className="text-[10px] uppercase text-[var(--ink-faint)]">Active</div>
                      <div>
                        {fleet.activeValidators}/{fleet.totalValidators}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[var(--ink-faint)]">Min node</div>
                      <div
                        className={
                          fleet.minActiveAvax !== null && fleet.minActiveAvax < 1
                            ? "text-[var(--accent)]"
                            : ""
                        }
                      >
                        {fleet.minActiveAvax !== null ? `${formatAvax(fleet.minActiveAvax)} AVAX` : "0 AVAX"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-[var(--ink-faint)]">Quorum</div>
                      <div>
                        {fleet.quorum.state === "below_quorum"
                          ? `${fleet.quorum.activeWeightPctNow}%`
                          : formatRunway(fleet.quorum.quorumLossDays)}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
