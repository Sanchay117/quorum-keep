import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="card-paper p-8">
          <div className="eyebrow text-[var(--ink-faint)]">404</div>
          <h1 className="heading-section mt-2 text-[26px] text-[var(--ink)]">
            Route not found
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-muted)]">
            Return to the live Avalanche L1 directory or open the Fuji batch top-up sandbox.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-full bg-[var(--dark-panel)] px-5 py-2.5 text-[13px] font-medium text-white"
            >
              Live Fleets
            </Link>
            <Link
              href="/try"
              className="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-5 py-2.5 text-[13px] font-medium text-[var(--ink)]"
            >
              Fuji Sandbox
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
