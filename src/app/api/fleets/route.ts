import { NextRequest, NextResponse } from "next/server";
import { getFleetDataset } from "@/lib/avalanche";
import type { NetworkId } from "@/lib/acp77";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const network: NetworkId = sp.get("network") === "fuji" ? "fuji" : "mainnet";
  const forceRefresh = sp.get("refresh") === "1";
  const multParam = Number(sp.get("feeMultiplier") ?? "1");
  const feeMultiplier =
    Number.isFinite(multParam) && multParam > 0 && multParam <= 20 ? multParam : 1;

  try {
    const dataset = await getFleetDataset(network, { forceRefresh, feeMultiplier });
    return NextResponse.json({
      network: dataset.network,
      source: dataset.source,
      fetchedAtIso: dataset.fetchedAtIso,
      avaxUsdPrice: dataset.avaxUsdPrice,
      totals: dataset.totals,
      fleets: dataset.fleets.map((f) => ({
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
        quorum: f.quorum,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load Avalanche L1 fleets" },
      { status: 500 },
    );
  }
}
