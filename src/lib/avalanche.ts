import mainnetSnapshot from "@/data/mainnet-snapshot.json";
import fujiSnapshot from "@/data/fuji-snapshot.json";
import {
  buildL1FleetSummary,
  sortFleetsByUrgency,
  type L1FleetSummary,
  type L1ValidatorRaw,
  type NetworkId,
} from "./acp77";

const DATA_API_BASE = "https://data-api.avax.network";
const CACHE_TTL_MS = 5 * 60 * 1000;

export interface FleetDataset {
  network: NetworkId;
  source: "live" | "snapshot";
  fetchedAtIso: string;
  avaxUsdPrice: number;
  rawValidators: L1ValidatorRaw[];
  subnetNames: Record<string, string>;
  fleets: L1FleetSummary[];
  totals: {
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
  };
}

interface SnapshotPayload {
  network: NetworkId;
  fetchedAtIso: string;
  avaxUsdPrice: number;
  subnetNames: Record<string, string>;
  validators: L1ValidatorRaw[];
}

interface CachedEntry {
  expiresAt: number;
  dataset: FleetDataset;
}

const cache = new Map<string, CachedEntry>();

async function fetchJson<T>(url: string, timeoutMs = 9000): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "quorum-keep/0.1" },
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return (await res.json()) as T;
}

async function fetchAvaxUsdPrice(fallback = 5.8): Promise<number> {
  try {
    const data = await fetchJson<{ "avalanche-2"?: { usd?: number } }>(
      "https://api.coingecko.com/api/v3/simple/price?ids=avalanche-2&vs_currencies=usd",
      4500,
    );
    const usd = data?.["avalanche-2"]?.usd;
    return typeof usd === "number" && Number.isFinite(usd) && usd > 0 ? usd : fallback;
  } catch {
    return fallback;
  }
}

async function fetchPaginatedValidators(network: NetworkId, maxPages = 24): Promise<L1ValidatorRaw[]> {
  const apiNet = network === "fuji" ? "testnet" : "mainnet";
  const all: L1ValidatorRaw[] = [];
  let pageToken: string | undefined;

  for (let i = 0; i < maxPages; i++) {
    const url =
      `${DATA_API_BASE}/v1/networks/${apiNet}/l1Validators?pageSize=100` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const page = await fetchJson<{
      validators?: Array<Record<string, unknown>>;
      nextPageToken?: string;
    }>(url, 9000);
    const rows = page.validators ?? [];
    for (const r of rows) {
      if (typeof r.validationId !== "string" || typeof r.subnetId !== "string") continue;
      all.push({
        validationId: r.validationId,
        validationIdHex: typeof r.validationIdHex === "string" ? r.validationIdHex : undefined,
        nodeId: typeof r.nodeId === "string" ? r.nodeId : "Unknown",
        subnetId: r.subnetId,
        weight: Number(r.weight ?? 0),
        remainingBalance: Number(r.remainingBalance ?? 0),
        creationTimestamp: typeof r.creationTimestamp === "number" ? r.creationTimestamp : undefined,
        remainingBalanceOwner:
          r.remainingBalanceOwner && typeof r.remainingBalanceOwner === "object"
            ? (r.remainingBalanceOwner as { addresses?: string[]; threshold?: number })
            : undefined,
      });
    }
    if (!page.nextPageToken || rows.length === 0) break;
    pageToken = page.nextPageToken;
  }
  return all;
}

async function fetchBlockchainNames(network: NetworkId, maxPages = 14): Promise<Record<string, string>> {
  const apiNet = network === "fuji" ? "testnet" : "mainnet";
  const map: Record<string, string> = {};
  let pageToken: string | undefined;

  for (let i = 0; i < maxPages; i++) {
    const url =
      `${DATA_API_BASE}/v1/networks/${apiNet}/blockchains?pageSize=100` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const page = await fetchJson<{
      blockchains?: Array<{ subnetId?: string; blockchainName?: string }>;
      nextPageToken?: string;
    }>(url, 8000);
    const rows = page.blockchains ?? [];
    for (const b of rows) {
      if (b.subnetId && b.blockchainName && !map[b.subnetId]) {
        map[b.subnetId] = b.blockchainName;
      }
    }
    if (!page.nextPageToken || rows.length === 0) break;
    pageToken = page.nextPageToken;
  }
  return map;
}

export function buildFleetDataset(
  network: NetworkId,
  source: "live" | "snapshot",
  fetchedAtIso: string,
  avaxUsdPrice: number,
  rawValidators: L1ValidatorRaw[],
  subnetNames: Record<string, string>,
  feeMultiplier = 1,
): FleetDataset {
  const bySubnet = new Map<string, L1ValidatorRaw[]>();
  for (const v of rawValidators) {
    const arr = bySubnet.get(v.subnetId);
    if (arr) arr.push(v);
    else bySubnet.set(v.subnetId, [v]);
  }

  const nowMs = Date.parse(fetchedAtIso) || Date.now();
  const fleetsRaw: L1FleetSummary[] = [];
  for (const [subnetId, vals] of bySubnet.entries()) {
    const name = subnetNames[subnetId] || subnetId.slice(0, 12);
    fleetsRaw.push(buildL1FleetSummary(subnetId, name, network, vals, feeMultiplier, nowMs));
  }

  const fleets = sortFleetsByUrgency(fleetsRaw);
  const totalValidators = rawValidators.length;
  const activeValidators = fleets.reduce((s, f) => s + f.activeValidators, 0);
  const deadValidators = fleets.reduce((s, f) => s + f.deadValidators, 0);
  const lowLt1Avax = fleets.reduce((s, f) => s + f.lowValidatorsLt1Avax, 0);
  const criticalLt7d = fleets.reduce((s, f) => s + f.criticalValidatorsLt7d, 0);
  const l1sBelowQuorum = fleets.filter((f) => f.quorum.state === "below_quorum").length;
  const l1sCriticalLt7d = fleets.filter((f) => f.quorum.state === "critical_lt_7d").length;
  const l1sWarningLt30d = fleets.filter((f) => f.quorum.state === "warning_lt_30d").length;
  const l1sAllDead = fleets.filter((f) => f.quorum.state === "already_dead").length;
  const l1sWithLowNodes = fleets.filter((f) => f.lowValidatorsLt1Avax > 0).length;
  const totalRemainingAvax = Number(
    fleets.reduce((s, f) => s + f.totalRemainingAvax, 0).toFixed(2),
  );

  return {
    network,
    source,
    fetchedAtIso,
    avaxUsdPrice,
    rawValidators,
    subnetNames,
    fleets,
    totals: {
      uniqueL1s: fleets.length,
      totalValidators,
      activeValidators,
      deadValidators,
      lowLt1Avax,
      criticalLt7d,
      l1sBelowQuorum,
      l1sCriticalLt7d,
      l1sWarningLt30d,
      l1sAllDead,
      l1sWithLowNodes,
      totalRemainingAvax,
    },
  };
}

export function getBundledSnapshot(network: NetworkId, feeMultiplier = 1): FleetDataset {
  const snap = (network === "fuji" ? fujiSnapshot : mainnetSnapshot) as unknown as SnapshotPayload;
  return buildFleetDataset(
    network,
    "snapshot",
    snap.fetchedAtIso,
    snap.avaxUsdPrice || 5.8,
    snap.validators,
    snap.subnetNames,
    feeMultiplier,
  );
}

export async function getFleetDataset(
  network: NetworkId,
  options?: { forceRefresh?: boolean; feeMultiplier?: number },
): Promise<FleetDataset> {
  const feeMultiplier = options?.feeMultiplier ?? 1;
  const key = `${network}:${feeMultiplier}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (!options?.forceRefresh && hit && hit.expiresAt > now) {
    return hit.dataset;
  }

  try {
    const [rawValidators, subnetNames, avaxUsdPrice] = await Promise.all([
      fetchPaginatedValidators(network, network === "fuji" ? 10 : 25),
      fetchBlockchainNames(network, network === "fuji" ? 8 : 14),
      fetchAvaxUsdPrice(5.8),
    ]);

    if (rawValidators.length === 0) {
      return getBundledSnapshot(network, feeMultiplier);
    }

    const dataset = buildFleetDataset(
      network,
      "live",
      new Date().toISOString(),
      avaxUsdPrice,
      rawValidators,
      subnetNames,
      feeMultiplier,
    );
    cache.set(key, { expiresAt: now + CACHE_TTL_MS, dataset });
    return dataset;
  } catch {
    return getBundledSnapshot(network, feeMultiplier);
  }
}

export async function getSingleFleet(
  subnetId: string,
  network: NetworkId,
  options?: { forceRefresh?: boolean; feeMultiplier?: number },
): Promise<{
  fleet: L1FleetSummary | null;
  rawValidators: L1ValidatorRaw[];
  source: "live" | "snapshot";
  fetchedAtIso: string;
  avaxUsdPrice: number;
}> {
  const dataset = await getFleetDataset(network, options);
  const fleet = dataset.fleets.find((f) => f.subnetId === subnetId) ?? null;
  const rawValidators = dataset.rawValidators.filter((v) => v.subnetId === subnetId);
  return {
    fleet,
    rawValidators,
    source: dataset.source,
    fetchedAtIso: dataset.fetchedAtIso,
    avaxUsdPrice: dataset.avaxUsdPrice,
  };
}

export function explorerPChainTxUrl(txId: string, network: NetworkId): string {
  return network === "fuji"
    ? `https://subnets-test.avax.network/p-chain/tx/${txId}`
    : `https://subnets.avax.network/p-chain/tx/${txId}`;
}

export function explorerSubnetUrl(subnetId: string, network: NetworkId): string {
  return network === "fuji"
    ? `https://subnets-test.avax.network/p-chain/subnet/${subnetId}`
    : `https://subnets.avax.network/p-chain/subnet/${subnetId}`;
}
