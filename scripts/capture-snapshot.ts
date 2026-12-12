import fs from "node:fs";
import path from "node:path";

const DATA_API = "https://data-api.avax.network";

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "quorum-keep-snapshot/0.1" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  return (await res.json()) as T;
}

async function capture(network: "mainnet" | "fuji", maxValPages: number, maxBcPages: number) {
  const apiNet = network === "fuji" ? "testnet" : "mainnet";
  const validators: Array<Record<string, unknown>> = [];
  let pt: string | undefined;
  for (let i = 0; i < maxValPages; i++) {
    const url =
      `${DATA_API}/v1/networks/${apiNet}/l1Validators?pageSize=100` +
      (pt ? `&pageToken=${encodeURIComponent(pt)}` : "");
    const d = await fetchJson<{ validators?: Array<Record<string, unknown>>; nextPageToken?: string }>(url);
    const rows = d.validators ?? [];
    for (const r of rows) {
      validators.push({
        validationId: r.validationId,
        validationIdHex: r.validationIdHex,
        nodeId: r.nodeId,
        subnetId: r.subnetId,
        weight: Number(r.weight ?? 0),
        remainingBalance: Number(r.remainingBalance ?? 0),
        creationTimestamp: r.creationTimestamp,
        remainingBalanceOwner: r.remainingBalanceOwner,
      });
    }
    if (!d.nextPageToken || rows.length === 0) break;
    pt = d.nextPageToken;
  }

  const subnetNames: Record<string, string> = {};
  let bcToken: string | undefined;
  for (let i = 0; i < maxBcPages; i++) {
    const bcUrl: string =
      `${DATA_API}/v1/networks/${apiNet}/blockchains?pageSize=100` +
      (bcToken ? `&pageToken=${encodeURIComponent(bcToken)}` : "");
    const bcData: {
      blockchains?: Array<{ subnetId?: string; blockchainName?: string }>;
      nextPageToken?: string;
    } = await fetchJson(bcUrl);
    const rows = bcData.blockchains ?? [];
    for (const b of rows) {
      if (b.subnetId && b.blockchainName && !subnetNames[b.subnetId]) {
        subnetNames[b.subnetId] = b.blockchainName;
      }
    }
    if (!bcData.nextPageToken || rows.length === 0) break;
    bcToken = bcData.nextPageToken;
  }

  let avaxUsdPrice = 5.8;
  try {
    const p = await fetchJson<{ "avalanche-2"?: { usd?: number } }>(
      "https://api.coingecko.com/api/v3/simple/price?ids=avalanche-2&vs_currencies=usd",
    );
    if (p["avalanche-2"]?.usd) avaxUsdPrice = p["avalanche-2"].usd;
  } catch {
    // keep default
  }

  const outDir = path.join(process.cwd(), "src", "data");
  fs.mkdirSync(outDir, { recursive: true });
  const payload = {
    network,
    fetchedAtIso: new Date().toISOString(),
    avaxUsdPrice,
    subnetNames,
    validators,
  };
  const outPath = path.join(outDir, `${network}-snapshot.json`);
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log(`Wrote ${outPath}: ${validators.length} validators, ${Object.keys(subnetNames).length} named chains, AVAX=$${avaxUsdPrice}`);
}

async function main() {
  await capture("mainnet", 25, 14);
  await capture("fuji", 6, 8);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
