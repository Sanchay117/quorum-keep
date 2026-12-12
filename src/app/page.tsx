import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { getFleetDataset } from "@/lib/avalanche";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { QuorumHeroDiagram } from "@/components/QuorumHeroDiagram";
import { FleetExplorer } from "@/components/FleetExplorer";
import { Reveal } from "@/components/Reveal";
import { formatRunway } from "@/lib/acp77";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    num: "01",
    title: "Read every validator on the subnet",
    body: "You pick an Avalanche L1 by name or subnet ID. Quorum Keep pulls all registered ACP-77 validators, weights, and remaining P-Chain nAVAX balances with no 20-node manual cap.",
  },
  {
    num: "02",
    title: "Walk the 67% quorum clock",
    body: "It sorts active nodes by remaining runway under the current ACP-77 burn rate (1.33 AVAX/30d baseline, or 2x/5x stress tests) and computes the exact hour weighted consensus drops below 67%.",
  },
  {
    num: "03",
    title: "Generate one batch refill plan",
    body: "Set a trigger (below 30 days) and a target runway (60 days). Quorum Keep computes the exact per-node AVAX delta, total USD cost, and new post-refill quorum survival curve.",
  },
  {
    num: "04",
    title: "Execute permissionlessly on P-Chain",
    body: "Sign the sequential IncreaseL1ValidatorBalanceTx batch in Core Wallet, export an executable platform-cli bash script for CI/ops, or verify live on Fuji with zero wallet setup.",
  },
];

const SPEC_ROWS = [
  { key: "Baseline burn rate", val: "1.33 AVAX / 30 days (44,333,333 nAVAX/day, adjustable 1x to 5x)" },
  { key: "Quorum threshold", val: "67% of registered L1 validator weight (Warp / ICM & Snowman consensus)" },
  { key: "P-Chain tx type", val: "IncreaseL1ValidatorBalanceTx (permissionless; any P-Chain key may fund)" },
  { key: "SDK integration", val: "@avalanche-sdk/client pChain.prepareIncreaseL1ValidatorBalanceTxn" },
  { key: "CLI export", val: "platform-cli l1 increase-validator-balance (bash runbook per L1)" },
  { key: "Fleet limit", val: "Unlimited validators per L1 (tracks all 89 Beam nodes or 1,228 Coqnet nodes)" },
];

export default async function HomePage() {
  const dataset = await getFleetDataset("mainnet");
  const beam =
    dataset.fleets.find((f) => f.name.toLowerCase() === "beam") ??
    dataset.fleets.find((f) => f.lowValidatorsLt1Avax > 0) ??
    dataset.fleets[0];
  const cliffDemo =
    dataset.fleets.find(
      (f) => f.quorum.quorumLossDays !== null && f.quorum.quorumLossDays > 0 && f.quorum.quorumLossDays <= 15 && f.totalValidators >= 5,
    ) ?? beam;

  const fleetRows = dataset.fleets.map((f) => ({
    subnetId: f.subnetId,
    name: f.name,
    network: f.network,
    totalValidators: f.totalValidators,
    activeValidators: f.activeValidators,
    deadValidators: f.deadValidators,
    lowValidatorsLt1Avax: f.lowValidatorsLt1Avax,
    criticalValidatorsLt7d: f.criticalValidatorsLt7d,
    totalRemainingAvax: f.totalRemainingAvax,
    minActiveAvax: f.minActiveAvax,
    minActiveDays: f.minActiveDays,
    quorum: {
      activeWeightPctNow: f.quorum.activeWeightPctNow,
      state: f.quorum.state,
      quorumLossDays: f.quorum.quorumLossDays,
      firstDropDays: f.quorum.firstDropDays,
    },
  }));

  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
        {/* Mechanism-mode dark hero panel */}
        <section className="dark-panel-surface rounded-[28px] p-6 text-white sm:rounded-[30px] sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="animate-rise lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#2f343d] bg-[#1e2228] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#c7cbd2]">
                <span className="dot-live h-1.5 w-1.5 rounded-full bg-[var(--accent-dark)]" />
                Avalanche ACP-77 · Live Mainnet &amp; Fuji
              </div>

              <h1 className="heading-display mt-5 text-[38px] text-white sm:text-[52px]">
                {dataset.totals.uniqueL1s} L1s.
                <br />
                One quorum clock.
                <br />
                <span className="text-[var(--accent-dark)]">One batch top-up.</span>
              </h1>

              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[#b4b9c2] sm:text-[16px]">
                Under Avalanche ACP-77, every L1 validator drains P-Chain AVAX continuously until its balance hits zero and it drops out of consensus. Quorum Keep computes the exact hour any Avalanche L1 loses 67% quorum and builds permissionless{" "}
                <code className="font-mono text-[13px] text-white">IncreaseL1ValidatorBalanceTx</code>{" "}
                batch refills without touching validator keys.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#fleets"
                  className="btn-tactile group inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-[14px] font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  Inspect live fleets
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </a>
                <Link
                  href="/try"
                  className="btn-tactile inline-flex items-center gap-2 rounded-full border border-[#3a404b] bg-[#1e2228] px-5 py-3 text-[14px] font-medium text-[#f6f5f2] hover:border-[#555d6b] hover:bg-[#282d35]"
                >
                  Try Fuji sandbox (no wallet)
                </Link>
              </div>
            </div>

            <div className="animate-rise lg:col-span-6" style={{ animationDelay: "90ms" }}>
              <QuorumHeroDiagram
                liveLowCount={dataset.totals.lowLt1Avax}
                liveTotalCount={dataset.totals.activeValidators}
                spotlightName={beam?.name ?? "beam"}
                spotlightSubnetId={beam?.subnetId}
                spotlightLow={beam?.lowValidatorsLt1Avax ?? 78}
                spotlightTotal={beam?.totalValidators ?? 89}
                spotlightMinDays={beam?.minActiveDays ?? 0.16}
              />
            </div>
          </div>
        </section>

        {/* Facts strip (3 claims + 1 explicit limit) */}
        <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Reveal delayMs={0}>
            <div className="card-paper h-full p-4">
              <div className="eyebrow text-[var(--ink-faint)]">Live mainnet coverage</div>
              <p className="mt-1.5 text-[13px] leading-snug text-[var(--ink)]">
                Reads all {dataset.totals.uniqueL1s} mainnet ACP-77 L1s and{" "}
                {dataset.totals.totalValidators.toLocaleString()} validators directly from Glacier.
              </p>
            </div>
          </Reveal>
          <Reveal delayMs={55}>
            <div className="card-paper h-full p-4">
              <div className="eyebrow text-[var(--ink-faint)]">Weighted quorum math</div>
              <p className="mt-1.5 text-[13px] leading-snug text-[var(--ink)]">
                Models real per-node weight against Avalanche&apos;s 67% Warp and Snowman floor.
              </p>
            </div>
          </Reveal>
          <Reveal delayMs={110}>
            <div className="card-paper h-full p-4">
              <div className="eyebrow text-[var(--ink-faint)]">Zero custody</div>
              <p className="mt-1.5 text-[13px] leading-snug text-[var(--ink)]">
                Refills are permissionless P-Chain transactions; validator keys never leave your nodes.
              </p>
            </div>
          </Reveal>
          <Reveal delayMs={165}>
            <div className="card-paper h-full border-[#e8d5b2] bg-[#fdfaf3] p-4">
              <div className="eyebrow text-[var(--warn)]">Current limit</div>
              <p className="mt-1.5 text-[13px] leading-snug text-[var(--ink)]">
                Mainnet refills sign via Core Wallet or exported CLI scripts today; automated C-Chain USDC to P-Chain refill is Milestone 2.
              </p>
            </div>
          </Reveal>
        </section>

        {/* Live Fleet Workbench */}
        <div className="mt-14">
          <FleetExplorer
            initialNetwork={dataset.network}
            initialSource={dataset.source}
            initialFetchedAtIso={dataset.fetchedAtIso}
            initialAvaxUsdPrice={dataset.avaxUsdPrice}
            initialTotals={dataset.totals}
            initialFleets={fleetRows}
          />
        </div>

        {/* Numbered 4 steps */}
        <section className="mt-16">
          <Reveal>
            <div className="eyebrow text-[var(--ink-faint)]">How the mechanism works</div>
            <h2 className="heading-section mt-1 text-[28px] text-[var(--ink)] sm:text-[34px]">
              Four steps from silent drain to verified runway
            </h2>
          </Reveal>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, idx) => (
              <Reveal key={s.num} delayMs={idx * 65}>
                <div className="card-interactive h-full p-5">
                  <div className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[11px] font-medium text-[var(--accent)]">
                    {s.num}
                  </div>
                  <h3 className="mt-3 text-[16px] font-medium tracking-[-0.02em] text-[var(--ink)]">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-muted)]">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Dark Operator Spec Sheet */}
        <Reveal className="mt-16">
          <section className="dark-panel-surface rounded-t-[36px] rounded-b-[28px] p-6 text-white sm:p-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <div className="eyebrow text-[var(--accent-dark)]">For L1 operators and DevOps</div>
                <h2 className="heading-section mt-2 text-[28px] text-white sm:text-[34px]">
                  Built for 90-node fleets, not one NodeID at a time
                </h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[#b4b9c2]">
                  Avalanche Builders Hub alerts cap each account at 20 manual NodeIDs and only send email. Console top-up handles one validator per form. Quorum Keep reads an entire subnet in one click and outputs one reproducible batch plan.
                </p>
                {beam && (
                  <Link
                    href={`/l1/${encodeURIComponent(beam.subnetId)}?net=mainnet`}
                    className="btn-tactile group mt-6 inline-flex items-center gap-2 rounded-full bg-[#f6f5f2] px-4 py-2.5 text-[13px] font-medium text-[var(--dark-panel)] hover:bg-[#e9e8e4]"
                  >
                    Open {beam.name} ({beam.totalValidators} nodes, {formatRunway(beam.minActiveDays)} min)
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                )}
              </div>

              <div className="rounded-[20px] border border-[var(--dark-hairline)] bg-[var(--dark-card)] p-5 lg:col-span-7">
                <div className="eyebrow text-[#8f96a3]">ACP-77 protocol parameters</div>
                <dl className="mt-4 divide-y divide-[var(--dark-hairline)]">
                  {SPEC_ROWS.map((row) => (
                    <div key={row.key} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-12 sm:gap-4">
                      <dt className="font-mono text-[12px] text-[#98a0ad] sm:col-span-4">{row.key}</dt>
                      <dd className="font-mono text-[12px] text-white sm:col-span-8">{row.val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </section>
        </Reveal>

        {/* Three Ways to Check */}
        <section className="mt-16">
          <Reveal>
            <div className="eyebrow text-[var(--ink-faint)]">Verify it yourself</div>
            <h2 className="heading-section mt-1 text-[28px] text-[var(--ink)] sm:text-[34px]">
              Three ways to check Quorum Keep in under two minutes
            </h2>
          </Reveal>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Reveal delayMs={0}>
              <Link href="/try" className="card-interactive group block h-full p-5 hover:border-[var(--ink)]">
                <div className="eyebrow text-[var(--accent)]">Try it · Fuji testnet · 30 sec</div>
                <h3 className="mt-2 text-[17px] font-medium text-[var(--ink)]">
                  Zero-wallet Fuji batch sandbox
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  Select live Fuji ACP-77 L1 validators, verify the P-Chain top-up payload against live Fuji fee state, or sign with Core Wallet.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 font-mono text-[12px] text-[var(--ink)] group-hover:underline">
                  Open /try <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </Reveal>

            <Reveal delayMs={70}>
              <Link
                href={cliffDemo ? `/l1/${encodeURIComponent(cliffDemo.subnetId)}?net=mainnet` : "/#fleets"}
                className="card-interactive group block h-full p-5 hover:border-[var(--ink)]"
              >
                <div className="eyebrow text-[var(--ink-faint)]">Simulate · Live mainnet · 45 sec</div>
                <h3 className="mt-2 text-[17px] font-medium text-[var(--ink)]">
                  Rescue {cliffDemo?.name ?? "L1"} ({formatRunway(cliffDemo?.quorum.quorumLossDays ?? null)} to 67% cliff)
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  Watch the 67% weighted quorum survival curve jump from {formatRunway(cliffDemo?.quorum.quorumLossDays ?? null)} to 60d+ after one batch refill and export the platform-cli bash runbook.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 font-mono text-[12px] text-[var(--ink)] group-hover:underline">
                  Inspect {cliffDemo?.name ?? "L1"} <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </Reveal>

            <Reveal delayMs={140}>
              <Link href="/proof" className="card-interactive group block h-full p-5 hover:border-[var(--ink)]">
                <div className="eyebrow text-[var(--ink-faint)]">Check it · Mainnet census · 60 sec</div>
                <h3 className="mt-2 text-[17px] font-medium text-[var(--ink)]">
                  Reproducible Dec 12, 2026 census
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
                  Audit our full 80-L1, 1,922-validator baseline measurement and re-query Glacier live to see what changed since Dec 12.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 font-mono text-[12px] text-[var(--ink)] group-hover:underline">
                  Open /proof <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </Link>
            </Reveal>
          </div>
        </section>

        {/* Honest Does and Doesn't Section */}
        <section className="mt-16">
          <div className="card-paper grid grid-cols-1 divide-y divide-[var(--hairline)] md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-8">
              <div className="eyebrow text-[var(--ok)]">What Quorum Keep does</div>
              <ul className="mt-4 space-y-3.5 text-[14px] leading-relaxed text-[var(--ink-muted)]">
                <li className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Tracks whole L1 fleets automatically.</strong>{" "}
                    Reads every ACP-77 validator on a subnet from Glacier without pasting individual NodeIDs.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Computes weighted 67% quorum loss.</strong>{" "}
                    Turns raw nAVAX balances into the exact timestamp consensus weight breaks under 1x, 2x, or 5x fee rates.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Builds and runs permissionless batch refills.</strong>{" "}
                    Signs sequential IncreaseL1ValidatorBalanceTx batches via Core Wallet or exports exact platform-cli bash scripts.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Keeps custody on your device.</strong>{" "}
                    Validator BLS keys, L1 admin keys, and mainnet treasury keys are never uploaded or stored.
                  </span>
                </li>
              </ul>
            </div>

            <div className="p-6 sm:p-8">
              <div className="eyebrow text-[var(--accent)]">What Quorum Keep doesn&apos;t do today</div>
              <ul className="mt-4 space-y-3.5 text-[14px] leading-relaxed text-[var(--ink-muted)]">
                <li className="flex gap-2.5">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Does not predict future P-Chain fee spikes.</strong>{" "}
                    ACP-77 continuous fees float with network demand; linear runway estimates shrink if fees surge (use the 2x/5x stress toggle).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Does not auto-bridge C-Chain USDC to P-Chain AVAX yet.</strong>{" "}
                    Automated C-Chain treasury swap and scheduled P-Chain keeper refills are scoped for Milestone 2 of the Team1 Mini Grant.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Cannot detect an offline node server with positive balance.</strong>{" "}
                    Quorum Keep guards P-Chain fee balance liveness; pair it with AvalancheGo process/Prometheus monitoring for machine uptime.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>
                    <strong className="font-medium text-[var(--ink)]">Cannot bundle multiple P-Chain top-ups into one atomic tx.</strong>{" "}
                    Avalanche P-Chain takes one IncreaseL1ValidatorBalanceTx per validationID, so Quorum Keep executes them sequentially with confirmation polling.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Close */}
        <Reveal>
          <section className="mt-14 text-center">
            <p className="heading-section mx-auto max-w-2xl text-[24px] text-[var(--ink)] sm:text-[30px]">
              No Avalanche L1 should lose consensus because a P-Chain balance quietly hit zero.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href="#fleets"
                className="btn-tactile group inline-flex items-center gap-2 rounded-full bg-[var(--dark-panel)] px-5 py-3 text-[14px] font-medium text-white hover:bg-[#272b31]"
              >
                Check your L1 now
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </a>
              <Link
                href="/try"
                className="btn-tactile inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-5 py-3 text-[14px] font-medium text-[var(--ink)] hover:border-[var(--ink)]"
              >
                Try Fuji sandbox
              </Link>
            </div>
          </section>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}
