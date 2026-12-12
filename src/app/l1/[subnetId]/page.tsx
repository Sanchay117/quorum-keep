import Link from "next/link";
import { getSingleFleet } from "@/lib/avalanche";
import type { NetworkId } from "@/lib/acp77";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { L1DetailWorkbench } from "@/components/L1DetailWorkbench";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ subnetId: string }>;
  searchParams: Promise<{ net?: string }>;
}

export default async function L1DetailPage({ params, searchParams }: PageProps) {
  const { subnetId } = await params;
  const sp = await searchParams;
  const network: NetworkId = sp.net === "fuji" ? "fuji" : "mainnet";
  const decodedId = decodeURIComponent(subnetId);

  const data = await getSingleFleet(decodedId, network);

  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <SiteHeader />
      {data.fleet ? (
        <L1DetailWorkbench
          subnetId={data.fleet.subnetId}
          l1Name={data.fleet.name}
          network={network}
          source={data.source}
          fetchedAtIso={data.fetchedAtIso}
          avaxUsdPrice={data.avaxUsdPrice}
          rawValidators={data.rawValidators}
        />
      ) : (
        <main className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <div className="card-paper p-8">
            <div className="eyebrow text-[var(--accent)]">Subnet not found on {network}</div>
            <h1 className="heading-section mt-2 text-[26px] text-[var(--ink)]">
              No ACP-77 validators returned for this subnet ID
            </h1>
            <p className="mt-2 break-all font-mono text-[12px] text-[var(--ink-muted)]">
              {decodedId}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/"
                className="rounded-full bg-[var(--dark-panel)] px-5 py-2.5 text-[13px] font-medium text-white"
              >
                Back to live fleets
              </Link>
              <Link
                href={`/l1/${encodeURIComponent(decodedId)}?net=${network === "fuji" ? "mainnet" : "fuji"}`}
                className="rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-5 py-2.5 text-[13px] font-medium text-[var(--ink)]"
              >
                Check {network === "fuji" ? "mainnet" : "fuji"} instead
              </Link>
            </div>
          </div>
        </main>
      )}
      <SiteFooter />
    </div>
  );
}
