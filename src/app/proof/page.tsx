import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { getBundledSnapshot, getFleetDataset } from "@/lib/avalanche";
import { formatAvax, formatRunway } from "@/lib/acp77";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ProofLiveCard } from "@/components/ProofLiveCard";

export const dynamic = "force-dynamic";

export default async function ProofPage() {
  const [live, baseline] = await Promise.all([
    getFleetDataset("mainnet"),
    Promise.resolve(getBundledSnapshot("mainnet")),
  ]);

  const highlighted = live.fleets
    .filter((f) => f.lowValidatorsLt1Avax > 0 || f.quorum.state === "below_quorum" || f.deadValidators > 0)
    .slice(0, 18);

  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="animate-rise">
          <div className="eyebrow text-[var(--accent)]">Reproducible Mainnet Evidence</div>
          <h1 className="heading-display mt-1 text-[34px] text-[var(--ink)] sm:text-[44px]">
            Avalanche ACP-77 L1 Balance Census
          </h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[var(--ink-muted)]">
            Before writing Quorum Keep, we queried every registered ACP-77 L1 validator on Avalanche Mainnet directly from{" "}
            <code className="font-mono text-[13px] text-[var(--ink)]">
              data-api.avax.network/v1/networks/mainnet/l1Validators
            </code>{" "}
            on December 12, 2026. Below is the baseline measurement side-by-side with the live read right now.
          </p>
        </div>

        {/* Baseline vs Live Comparison */}
        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="card-paper p-5">
            <div className="eyebrow text-[var(--ink-faint)]">
              Recorded Baseline · {baseline.fetchedAtIso.slice(0, 16).replace("T", " ")} UTC
            </div>
            <dl className="mt-4 space-y-2.5 font-mono text-[13px] tabular-nums">
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">Unique mainnet L1s</dt>
                <dd className="font-medium text-[var(--ink)]">{baseline.totals.uniqueL1s}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">Total ACP-77 validators</dt>
                <dd className="font-medium text-[var(--ink)]">{baseline.totals.totalValidators.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">Inactive at 0 AVAX</dt>
                <dd className="font-medium text-[var(--ink)]">
                  {baseline.totals.deadValidators.toLocaleString()} (
                  {Math.round((baseline.totals.deadValidators / Math.max(1, baseline.totals.totalValidators)) * 100)}%)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">Live nodes &lt; 1.0 AVAX (&lt;22d)</dt>
                <dd className="font-medium text-[var(--accent)]">
                  {baseline.totals.lowLt1Avax} of {baseline.totals.activeValidators} (
                  {Math.round((baseline.totals.lowLt1Avax / Math.max(1, baseline.totals.activeValidators)) * 100)}%)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">Live L1s with &lt;1 AVAX nodes</dt>
                <dd className="font-medium text-[var(--ink)]">{baseline.totals.l1sWithLowNodes}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-muted)]">L1s partially dead / below 67%</dt>
                <dd className="font-medium text-[var(--danger)]">{baseline.totals.l1sBelowQuorum}</dd>
              </div>
            </dl>
          </div>

          <ProofLiveCard
            initialSource={live.source}
            initialFetchedAtIso={live.fetchedAtIso}
            initialTotals={live.totals}
          />
        </div>

        {/* Highlighted mainnet L1s table */}
        <section className="mt-10">
          <div className="eyebrow text-[var(--ink-faint)]">Live mainnet L1s with low or zero-balance validators</div>
          <div className="card-paper mt-3 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-[12px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--ground-alt)]/60">
                    <th className="eyebrow px-4 py-3 text-[var(--ink-faint)]">L1 Name</th>
                    <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Total</th>
                    <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Dead (0)</th>
                    <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Low (&lt;1)</th>
                    <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Min Active</th>
                    <th className="eyebrow px-3 py-3 text-right text-[var(--ink-faint)]">Quorum Loss</th>
                    <th className="eyebrow px-4 py-3 text-right text-[var(--ink-faint)]">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {highlighted.map((f) => (
                    <tr key={f.subnetId} className="hover:bg-[var(--ground)]/70">
                      <td className="px-4 py-3 font-sans">
                        <div className="font-medium text-[13px] text-[var(--ink)]">{f.name}</div>
                        <div className="font-mono text-[10px] text-[var(--ink-faint)]">
                          {f.subnetId.slice(0, 12)}...{f.subnetId.slice(-6)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">{f.totalValidators}</td>
                      <td className="px-3 py-3 text-right text-[var(--ink-muted)]">{f.deadValidators}</td>
                      <td className="px-3 py-3 text-right text-[var(--accent)]">{f.lowValidatorsLt1Avax}</td>
                      <td className="px-3 py-3 text-right">
                        {f.minActiveAvax !== null ? `${formatAvax(f.minActiveAvax)} AVAX` : "0 AVAX"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {f.quorum.state === "below_quorum"
                          ? `Now (${f.quorum.activeWeightPctNow}%)`
                          : f.quorum.state === "already_dead"
                            ? "0% active"
                            : formatRunway(f.quorum.quorumLossDays)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/l1/${encodeURIComponent(f.subnetId)}?net=mainnet`}
                          className="inline-flex items-center gap-1 text-[var(--ink)] underline underline-offset-4"
                        >
                          Open <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Methodology */}
        <section className="card-subtle mt-10 p-6">
          <div className="eyebrow text-[var(--ink-faint)]">Method and reproducibility</div>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
            <li>
              Paginate{" "}
              <a
                href="https://data-api.avax.network/v1/networks/mainnet/l1Validators?pageSize=100"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[12px] text-[var(--ink)] underline"
              >
                Glacier /l1Validators <ExternalLink className="h-3 w-3" />
              </a>{" "}
              and join <code className="font-mono text-[12px] text-[var(--ink)]">subnetId</code> with{" "}
              <code className="font-mono text-[12px] text-[var(--ink)]">/blockchains</code>.
            </li>
            <li>
              Convert each validator&apos;s integer <code className="font-mono text-[12px] text-[var(--ink)]">remainingBalance</code> (nAVAX) into runway days using Ava Labs&apos; baseline continuous burn (<code className="font-mono text-[12px] text-[var(--ink)]">1,330,000,000 nAVAX / 30 days</code>, matching <code className="font-mono text-[12px] text-[var(--ink)]">ava-labs/builders-hub</code>).
            </li>
            <li>
              Walk active validators in depletion order, subtracting each validator&apos;s <code className="font-mono text-[12px] text-[var(--ink)]">weight</code> from total registered weight to find the first timestamp where active consensus weight drops below 67%.
            </li>
            <li>
              Re-run locally anytime with <code className="font-mono text-[12px] text-[var(--ink)]">pnpm snapshot</code> and <code className="font-mono text-[12px] text-[var(--ink)]">pnpm test</code>.
            </li>
          </ol>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
