import { getFleetDataset } from "@/lib/avalanche";
import { getFujiDemoStatus } from "@/lib/pchain-fuji";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FujiSandboxClient } from "@/components/FujiSandboxClient";

export const dynamic = "force-dynamic";

export default async function TryPage() {
  const [fujiData, demoStatus] = await Promise.all([
    getFleetDataset("fuji"),
    getFujiDemoStatus(),
  ]);

  return (
    <div className="min-h-screen bg-[var(--ground)]">
      <SiteHeader />
      <FujiSandboxClient
        fujiFleets={fujiData.fleets}
        source={fujiData.source}
        fetchedAtIso={fujiData.fetchedAtIso}
        initialDemoStatus={demoStatus}
      />
      <SiteFooter />
    </div>
  );
}
