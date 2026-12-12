import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[var(--hairline)] bg-[var(--ground-alt)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div>
            <div className="font-medium text-[15px] text-[var(--ink)]">Quorum Keep</div>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-muted)]">
              ACP-77 fleet runway monitor, 67% quorum-loss calculator, and permissionless batch P-Chain top-up tool for Avalanche L1s.
            </p>
          </div>
          <div>
            <div className="eyebrow text-[var(--ink-faint)]">Product</div>
            <ul className="mt-2.5 space-y-1.5 text-[13px] text-[var(--ink-muted)]">
              <li>
                <Link href="/#fleets" className="hover:text-[var(--ink)]">
                  Live 80-L1 fleet table
                </Link>
              </li>
              <li>
                <Link href="/try" className="hover:text-[var(--ink)]">
                  Zero-wallet Fuji sandbox
                </Link>
              </li>
              <li>
                <Link href="/proof" className="hover:text-[var(--ink)]">
                  Dec 12, 2026 mainnet census
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="eyebrow text-[var(--ink-faint)]">Sources</div>
            <ul className="mt-2.5 space-y-1.5 text-[13px] text-[var(--ink-muted)]">
              <li>
                <a
                  href="https://data-api.avax.network/v1/networks/mainnet/l1Validators"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--ink)]"
                >
                  Glacier L1 Validators API
                </a>
              </li>
              <li>
                <a
                  href="https://subnets.avax.network/p-chain"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--ink)]"
                >
                  Avalanche P-Chain Explorer
                </a>
              </li>
              <li>
                <a
                  href="https://docs.avax.network/grants/team1-mini-grants"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--ink)]"
                >
                  Team1 Mini Grants
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-[var(--hairline)] pt-5 font-mono text-[11px] text-[var(--ink-faint)]">
          Reads live Avalanche Mainnet and Fuji P-Chain data. Runway estimates assume baseline ACP-77 continuous burn (1.33 AVAX / 30 days) unless stress-tested; never holds validator or L1 admin keys.
        </div>
      </div>
    </footer>
  );
}
