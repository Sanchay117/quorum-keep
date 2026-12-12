import { buildRefillPlan, formatAvax, formatRunway, type NetworkId } from "../src/lib/acp77";
import { getFleetDataset } from "../src/lib/avalanche";

function parseArgs(argv: string[]) {
  let target = "";
  let network: NetworkId = "mainnet";
  let triggerBelowDays = 30;
  let targetRunwayDays = 60;
  let feeMultiplier = 1;
  let includeDead = false;
  let emitSh = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--network" && argv[i + 1]) {
      network = argv[++i] === "fuji" ? "fuji" : "mainnet";
    } else if (a === "--below" && argv[i + 1]) {
      triggerBelowDays = Number(argv[++i]) || 30;
    } else if (a === "--target" && argv[i + 1]) {
      targetRunwayDays = Number(argv[++i]) || 60;
    } else if (a === "--fee-mult" && argv[i + 1]) {
      feeMultiplier = Number(argv[++i]) || 1;
    } else if (a === "--include-dead") {
      includeDead = true;
    } else if (a === "--emit-sh") {
      emitSh = true;
    } else if (!a.startsWith("-")) {
      target = a;
    }
  }
  return { target, network, triggerBelowDays, targetRunwayDays, feeMultiplier, includeDead, emitSh };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const dataset = await getFleetDataset(opts.network, { feeMultiplier: opts.feeMultiplier });

  if (!opts.target) {
    console.log(`Quorum Keep (${dataset.network}, ${dataset.source}, ${dataset.fetchedAtIso})`);
    console.log(
      `L1s: ${dataset.totals.uniqueL1s} | Live nodes: ${dataset.totals.activeValidators} | Dead (0 AVAX): ${dataset.totals.deadValidators} | Live <1 AVAX: ${dataset.totals.lowLt1Avax}`,
    );
    console.log("\nTop 10 L1s needing attention:");
    for (const f of dataset.fleets.slice(0, 10)) {
      const q =
        f.quorum.state === "below_quorum"
          ? `BELOW (${f.quorum.activeWeightPctNow}%)`
          : formatRunway(f.quorum.quorumLossDays);
      console.log(
        `  ${f.name.padEnd(22)} active=${String(f.activeValidators).padStart(3)}/${String(f.totalValidators).padEnd(4)} low(<1)=${String(f.lowValidatorsLt1Avax).padStart(2)} min=${f.minActiveAvax !== null ? formatAvax(f.minActiveAvax) + " AVAX" : "0 AVAX"} quorumLoss=${q}`,
      );
    }
    return;
  }

  const qLower = opts.target.toLowerCase();
  const fleet = dataset.fleets.find(
    (f) => f.subnetId.toLowerCase() === qLower || f.name.toLowerCase() === qLower,
  );
  if (!fleet) {
    console.error(`No L1 found matching "${opts.target}" on ${opts.network}`);
    process.exit(1);
  }

  const raw = dataset.rawValidators.filter((v) => v.subnetId === fleet.subnetId);
  const plan = buildRefillPlan(fleet, raw, {
    triggerBelowDays: opts.triggerBelowDays,
    targetRunwayDays: opts.targetRunwayDays,
    feeMultiplier: opts.feeMultiplier,
    includeDead: opts.includeDead,
    avaxUsdPrice: dataset.avaxUsdPrice,
  });

  if (opts.emitSh) {
    console.log(plan.bashScript);
    return;
  }

  console.log(`L1: ${fleet.name} (${fleet.subnetId}) on ${fleet.network} [${dataset.source}]`);
  console.log(`Active consensus weight: ${fleet.quorum.activeWeightPctNow}% (${fleet.activeValidators}/${fleet.totalValidators} validators)`);
  console.log(`Quorum loss BEFORE refill: ${formatRunway(plan.beforeQuorum.quorumLossDays)}`);
  console.log(`Quorum loss AFTER refill:  ${formatRunway(plan.afterQuorum.quorumLossDays)}`);
  console.log(`Validators to refill: ${plan.items.length} | Total: ${plan.totalAvax.toFixed(4)} AVAX (~$${plan.totalUsd.toFixed(2)} USD)`);
  if (plan.items.length > 0) {
    console.log("\nFirst 5 planned refills:");
    for (const it of plan.items.slice(0, 5)) {
      console.log(
        `  ${it.nodeId} | now=${formatAvax(it.currentAvax)} AVAX (${formatRunway(it.currentDays)}) | +${it.topUpAvax.toFixed(4)} AVAX -> ${formatRunway(it.newDays)}`,
      );
    }
    console.log("\nRun with --emit-sh to output the full executable platform-cli bash script.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
