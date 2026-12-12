export type NetworkId = "mainnet" | "fuji";

export const NANO_AVAX = 1_000_000_000;
export const BASE_MONTHLY_FEE_NAVAX = 1_330_000_000; // 1.33 AVAX / 30 days (Ava Labs Builders Hub baseline)
export const BASE_DAILY_FEE_NAVAX = BASE_MONTHLY_FEE_NAVAX / 30;
export const QUORUM_THRESHOLD_PCT = 67; // Avalanche Warp Messaging / Snowman L1 quorum (> 2/3 weighted stake)

export interface L1ValidatorRaw {
  validationId: string;
  validationIdHex?: string;
  nodeId: string;
  subnetId: string;
  weight: number;
  remainingBalance: number; // nAVAX
  creationTimestamp?: number;
  remainingBalanceOwner?: {
    addresses?: string[];
    threshold?: number;
  };
}

export type ValidatorStatus = "dead" | "critical" | "low" | "watch" | "healthy";

export interface ValidatorRunway {
  validationId: string;
  nodeId: string;
  subnetId: string;
  weight: number;
  weightSharePct: number;
  remainingNanoAvax: number;
  remainingAvax: number;
  daysRemaining: number;
  depletesAtIso: string | null;
  status: ValidatorStatus;
  creationTimestamp?: number;
  ownerAddress?: string;
}

export interface QuorumStep {
  atDays: number;
  atIso: string;
  activeWeight: number;
  activeWeightPct: number;
  activeCount: number;
  droppedCount: number;
  droppedNodeId?: string;
}

export type FleetHealthState =
  | "already_dead"
  | "below_quorum"
  | "critical_lt_7d"
  | "warning_lt_30d"
  | "stable";

export interface QuorumTimeline {
  totalWeight: number;
  activeWeightNow: number;
  activeWeightPctNow: number;
  quorumThresholdPct: number;
  state: FleetHealthState;
  firstDropDays: number | null;
  firstDropIso: string | null;
  firstDropNodeId: string | null;
  quorumLossDays: number | null;
  quorumLossIso: string | null;
  quorumBreakerNodeId: string | null;
  steps: QuorumStep[];
}

export interface L1FleetSummary {
  subnetId: string;
  name: string;
  network: NetworkId;
  totalValidators: number;
  activeValidators: number;
  deadValidators: number;
  lowValidatorsLt1Avax: number;
  criticalValidatorsLt7d: number;
  totalRemainingAvax: number;
  minActiveAvax: number | null;
  minActiveDays: number | null;
  quorum: QuorumTimeline;
  validators: ValidatorRunway[];
}

export interface RefillPlanOptions {
  triggerBelowDays: number;
  targetRunwayDays: number;
  feeMultiplier?: number;
  includeDead?: boolean;
  avaxUsdPrice?: number;
  nowMs?: number;
  onlyValidationIds?: string[];
}

export interface RefillPlanItem {
  validationId: string;
  nodeId: string;
  weight: number;
  weightSharePct: number;
  currentAvax: number;
  currentDays: number;
  topUpAvax: number;
  topUpNanoAvax: number;
  newAvax: number;
  newDays: number;
  estimatedUsd: number;
  cliCommand: string;
}

export interface RefillPlan {
  subnetId: string;
  l1Name: string;
  network: NetworkId;
  triggerBelowDays: number;
  targetRunwayDays: number;
  feeMultiplier: number;
  includeDead: boolean;
  items: RefillPlanItem[];
  totalAvax: number;
  totalNanoAvax: number;
  totalUsd: number;
  beforeQuorum: QuorumTimeline;
  afterQuorum: QuorumTimeline;
  quorumDaysGained: number | null;
  bashScript: string;
  sdkPayloadJson: string;
}

export function dailyBurnNanoAvax(feeMultiplier = 1): number {
  const mult = Number.isFinite(feeMultiplier) && feeMultiplier > 0 ? feeMultiplier : 1;
  return BASE_DAILY_FEE_NAVAX * mult;
}

export function estimateDaysRemaining(remainingNanoAvax: number, feeMultiplier = 1): number {
  if (!Number.isFinite(remainingNanoAvax) || remainingNanoAvax <= 0) return 0;
  return remainingNanoAvax / dailyBurnNanoAvax(feeMultiplier);
}

export function classifyValidator(remainingNanoAvax: number, daysRemaining: number): ValidatorStatus {
  if (remainingNanoAvax <= 0) return "dead";
  if (daysRemaining < 7) return "critical";
  if (remainingNanoAvax < NANO_AVAX || daysRemaining < 22.5) return "low";
  if (daysRemaining < 45) return "watch";
  return "healthy";
}

export function formatRunway(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return "None";
  if (days <= 0) return "0h (inactive)";
  if (days < 1) {
    const hrs = Math.max(0.1, days * 24);
    return hrs < 10 ? `${hrs.toFixed(1)}h` : `${Math.round(hrs)}h`;
  }
  if (days < 14) return `${days.toFixed(1)}d`;
  if (days > 365) return `${Math.round(days)}d`;
  return `${Math.round(days)}d`;
}

export function formatAvax(avax: number, decimals = 4): string {
  if (!Number.isFinite(avax)) return "0";
  if (avax === 0) return "0";
  if (avax >= 100) return avax.toFixed(2);
  if (avax >= 1) return avax.toFixed(3);
  return avax.toFixed(decimals);
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd)) return "$0";
  if (usd >= 1000) return `$${Math.round(usd).toLocaleString("en-US")}`;
  if (usd >= 10) return `$${usd.toFixed(2)}`;
  return `$${usd.toFixed(2)}`;
}

export function simulateQuorumTimeline(
  validators: L1ValidatorRaw[],
  feeMultiplier = 1,
  nowMs = Date.now(),
): QuorumTimeline {
  const totalWeight = validators.reduce((sum, v) => sum + Math.max(0, Number(v.weight) || 0), 0);
  const active = validators
    .filter((v) => (Number(v.remainingBalance) || 0) > 0)
    .map((v) => ({
      ...v,
      weight: Math.max(0, Number(v.weight) || 0),
      remainingBalance: Math.max(0, Number(v.remainingBalance) || 0),
      days: estimateDaysRemaining(Number(v.remainingBalance) || 0, feeMultiplier),
    }))
    .sort((a, b) => a.days - b.days);

  const activeWeightNow = active.reduce((sum, v) => sum + v.weight, 0);
  const activeWeightPctNow = totalWeight > 0 ? (activeWeightNow / totalWeight) * 100 : 0;

  const nowIso = new Date(nowMs).toISOString();
  const steps: QuorumStep[] = [
    {
      atDays: 0,
      atIso: nowIso,
      activeWeight: activeWeightNow,
      activeWeightPct: Number(activeWeightPctNow.toFixed(2)),
      activeCount: active.length,
      droppedCount: validators.length - active.length,
    },
  ];

  if (validators.length === 0 || active.length === 0 || totalWeight === 0) {
    return {
      totalWeight,
      activeWeightNow: 0,
      activeWeightPctNow: 0,
      quorumThresholdPct: QUORUM_THRESHOLD_PCT,
      state: "already_dead",
      firstDropDays: null,
      firstDropIso: null,
      firstDropNodeId: null,
      quorumLossDays: 0,
      quorumLossIso: nowIso,
      quorumBreakerNodeId: null,
      steps,
    };
  }

  let runningWeight = activeWeightNow;
  let runningCount = active.length;
  let droppedCount = validators.length - active.length;
  let quorumLossDays: number | null = activeWeightPctNow < QUORUM_THRESHOLD_PCT ? 0 : null;
  let quorumLossIso: string | null = activeWeightPctNow < QUORUM_THRESHOLD_PCT ? nowIso : null;
  let quorumBreakerNodeId: string | null = null;

  const firstDropDays = active[0].days;
  const firstDropIso = new Date(nowMs + firstDropDays * 86_400_000).toISOString();
  const firstDropNodeId = active[0].nodeId;

  for (const v of active) {
    runningWeight = Math.max(0, runningWeight - v.weight);
    runningCount -= 1;
    droppedCount += 1;
    const pct = totalWeight > 0 ? (runningWeight / totalWeight) * 100 : 0;
    const atIso = new Date(nowMs + v.days * 86_400_000).toISOString();

    steps.push({
      atDays: Number(v.days.toFixed(4)),
      atIso,
      activeWeight: runningWeight,
      activeWeightPct: Number(pct.toFixed(2)),
      activeCount: runningCount,
      droppedCount,
      droppedNodeId: v.nodeId,
    });

    if (quorumLossDays === null && pct < QUORUM_THRESHOLD_PCT) {
      quorumLossDays = v.days;
      quorumLossIso = atIso;
      quorumBreakerNodeId = v.nodeId;
    }
  }

  let state: FleetHealthState = "stable";
  if (activeWeightPctNow < QUORUM_THRESHOLD_PCT) {
    state = "below_quorum";
  } else if (quorumLossDays !== null && quorumLossDays < 7) {
    state = "critical_lt_7d";
  } else if (quorumLossDays !== null && quorumLossDays < 30) {
    state = "warning_lt_30d";
  }

  return {
    totalWeight,
    activeWeightNow,
    activeWeightPctNow: Number(activeWeightPctNow.toFixed(2)),
    quorumThresholdPct: QUORUM_THRESHOLD_PCT,
    state,
    firstDropDays,
    firstDropIso,
    firstDropNodeId,
    quorumLossDays,
    quorumLossIso,
    quorumBreakerNodeId,
    steps,
  };
}

export function buildL1FleetSummary(
  subnetId: string,
  name: string,
  network: NetworkId,
  rawValidators: L1ValidatorRaw[],
  feeMultiplier = 1,
  nowMs = Date.now(),
): L1FleetSummary {
  const totalWeight = rawValidators.reduce((sum, v) => sum + Math.max(0, Number(v.weight) || 0), 0);
  const validators: ValidatorRunway[] = rawValidators
    .map((v) => {
      const weight = Math.max(0, Number(v.weight) || 0);
      const remainingNanoAvax = Math.max(0, Number(v.remainingBalance) || 0);
      const remainingAvax = remainingNanoAvax / NANO_AVAX;
      const daysRemaining = estimateDaysRemaining(remainingNanoAvax, feeMultiplier);
      const depletesAtIso =
        remainingNanoAvax > 0 ? new Date(nowMs + daysRemaining * 86_400_000).toISOString() : null;
      return {
        validationId: v.validationId,
        nodeId: v.nodeId,
        subnetId: v.subnetId || subnetId,
        weight,
        weightSharePct: totalWeight > 0 ? Number(((weight / totalWeight) * 100).toFixed(2)) : 0,
        remainingNanoAvax,
        remainingAvax,
        daysRemaining,
        depletesAtIso,
        status: classifyValidator(remainingNanoAvax, daysRemaining),
        creationTimestamp: v.creationTimestamp,
        ownerAddress: v.remainingBalanceOwner?.addresses?.[0],
      };
    })
    .sort((a, b) => {
      // Active at-risk nodes first (lowest positive balance first), then dead nodes at bottom
      if (a.remainingNanoAvax === 0 && b.remainingNanoAvax > 0) return 1;
      if (b.remainingNanoAvax === 0 && a.remainingNanoAvax > 0) return -1;
      return a.remainingNanoAvax - b.remainingNanoAvax;
    });

  const active = validators.filter((v) => v.remainingNanoAvax > 0);
  const deadValidators = validators.length - active.length;
  const lowValidatorsLt1Avax = active.filter((v) => v.remainingNanoAvax < NANO_AVAX).length;
  const criticalValidatorsLt7d = active.filter((v) => v.daysRemaining < 7).length;
  const totalRemainingAvax = validators.reduce((sum, v) => sum + v.remainingAvax, 0);
  const minActiveAvax = active.length > 0 ? active[0].remainingAvax : null;
  const minActiveDays = active.length > 0 ? active[0].daysRemaining : null;
  const quorum = simulateQuorumTimeline(rawValidators, feeMultiplier, nowMs);

  return {
    subnetId,
    name: name || subnetId.slice(0, 12),
    network,
    totalValidators: validators.length,
    activeValidators: active.length,
    deadValidators,
    lowValidatorsLt1Avax,
    criticalValidatorsLt7d,
    totalRemainingAvax: Number(totalRemainingAvax.toFixed(4)),
    minActiveAvax,
    minActiveDays,
    quorum,
    validators,
  };
}

export function buildRefillPlan(
  fleet: L1FleetSummary,
  rawValidators: L1ValidatorRaw[],
  opts: RefillPlanOptions,
): RefillPlan {
  const feeMultiplier = opts.feeMultiplier && opts.feeMultiplier > 0 ? opts.feeMultiplier : 1;
  const includeDead = Boolean(opts.includeDead);
  const avaxUsdPrice = opts.avaxUsdPrice && opts.avaxUsdPrice > 0 ? opts.avaxUsdPrice : 5.8;
  const nowMs = opts.nowMs ?? Date.now();
  const triggerBelowDays = Math.max(1, opts.triggerBelowDays);
  const targetRunwayDays = Math.max(triggerBelowDays, opts.targetRunwayDays);
  const dailyBurn = dailyBurnNanoAvax(feeMultiplier);
  const allowedIds = opts.onlyValidationIds ? new Set(opts.onlyValidationIds) : null;

  const beforeQuorum = simulateQuorumTimeline(rawValidators, feeMultiplier, nowMs);
  const items: RefillPlanItem[] = [];
  const topUpById = new Map<string, number>();

  for (const v of fleet.validators) {
    if (allowedIds && !allowedIds.has(v.validationId)) continue;
    const isDead = v.remainingNanoAvax <= 0;
    if (isDead && !includeDead) continue;
    if (!isDead && v.daysRemaining >= triggerBelowDays) continue;

    const targetNano = Math.ceil(targetRunwayDays * dailyBurn);
    const rawDeltaNano = Math.max(0, targetNano - v.remainingNanoAvax);
    if (rawDeltaNano <= 0) continue;

    // Round UP to 4 decimal places in AVAX (min 0.001 AVAX) for clean P-Chain tx amounts
    const topUpAvax = Math.max(0.001, Math.ceil((rawDeltaNano / NANO_AVAX) * 10_000) / 10_000);
    const topUpNanoAvax = Math.round(topUpAvax * NANO_AVAX);
    const newNano = v.remainingNanoAvax + topUpNanoAvax;
    const newAvax = newNano / NANO_AVAX;
    const newDays = estimateDaysRemaining(newNano, feeMultiplier);

    topUpById.set(v.validationId, topUpNanoAvax);
    items.push({
      validationId: v.validationId,
      nodeId: v.nodeId,
      weight: v.weight,
      weightSharePct: v.weightSharePct,
      currentAvax: v.remainingAvax,
      currentDays: v.daysRemaining,
      topUpAvax,
      topUpNanoAvax,
      newAvax,
      newDays,
      estimatedUsd: Number((topUpAvax * avaxUsdPrice).toFixed(2)),
      cliCommand: `platform-cli l1 increase-validator-balance --validation-id ${v.validationId} --balance ${topUpAvax.toFixed(4)} --network ${fleet.network} --key-name "$AVAX_KEY_NAME"`,
    });
  }

  const simulatedAfter: L1ValidatorRaw[] = rawValidators.map((v) => {
    const add = topUpById.get(v.validationId) ?? 0;
    return {
      ...v,
      remainingBalance: Math.max(0, Number(v.remainingBalance) || 0) + add,
    };
  });

  const afterQuorum = simulateQuorumTimeline(simulatedAfter, feeMultiplier, nowMs);
  const totalNanoAvax = items.reduce((s, i) => s + i.topUpNanoAvax, 0);
  const totalAvax = Number((totalNanoAvax / NANO_AVAX).toFixed(4));
  const totalUsd = Number((totalAvax * avaxUsdPrice).toFixed(2));

  let quorumDaysGained: number | null = null;
  if (beforeQuorum.quorumLossDays !== null && afterQuorum.quorumLossDays !== null) {
    quorumDaysGained = Number((afterQuorum.quorumLossDays - beforeQuorum.quorumLossDays).toFixed(2));
  }

  const scriptLines = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    `# Quorum Keep ACP-77 Batch Refill Runbook`,
    `# L1: ${fleet.name} (${fleet.subnetId}) on ${fleet.network}`,
    `# Generated: ${new Date(nowMs).toISOString()}`,
    `# Policy: top up ${items.length} validator(s) below ${triggerBelowDays}d to ${targetRunwayDays}d runway (fee ${feeMultiplier}x baseline)`,
    `# Total funding required: ${totalAvax.toFixed(4)} AVAX (~$${totalUsd.toFixed(2)} USD)`,
    `AVAX_KEY_NAME="\${AVAX_KEY_NAME:-ops-pchain-key}"`,
    "",
    ...items.map(
      (it, idx) =>
        `echo "[${idx + 1}/${items.length}] Topping up ${it.nodeId} (+${it.topUpAvax.toFixed(4)} AVAX -> ${Math.round(it.newDays)}d)"\n${it.cliCommand}`,
    ),
    "",
    `echo "Done: topped up ${items.length} validator(s) with ${totalAvax.toFixed(4)} AVAX total."`,
  ];

  const sdkPayloadJson = JSON.stringify(
    {
      program: "quorum-keep",
      network: fleet.network,
      subnetId: fleet.subnetId,
      l1Name: fleet.name,
      policy: { triggerBelowDays, targetRunwayDays, feeMultiplier, includeDead },
      totalAvax,
      transactions: items.map((it) => ({
        method: "pChain.prepareIncreaseL1ValidatorBalanceTxn",
        validationId: it.validationId,
        nodeId: it.nodeId,
        balanceInAvax: it.topUpAvax,
        balanceInNanoAvax: String(it.topUpNanoAvax),
      })),
    },
    null,
    2,
  );

  return {
    subnetId: fleet.subnetId,
    l1Name: fleet.name,
    network: fleet.network,
    triggerBelowDays,
    targetRunwayDays,
    feeMultiplier,
    includeDead,
    items,
    totalAvax,
    totalNanoAvax,
    totalUsd,
    beforeQuorum,
    afterQuorum,
    quorumDaysGained,
    bashScript: scriptLines.join("\n"),
    sdkPayloadJson,
  };
}

export function sortFleetsByUrgency(fleets: L1FleetSummary[]): L1FleetSummary[] {
  const rank = (f: L1FleetSummary): number => {
    if (f.quorum.state === "below_quorum") return 0; // partially dead, quorum broken right now!
    if (f.quorum.state === "critical_lt_7d") return 1;
    if (f.quorum.state === "warning_lt_30d") return 2;
    if (f.lowValidatorsLt1Avax > 0) return 3;
    if (f.quorum.state === "stable") return 4;
    return 5; // already_dead (100% zero balance)
  };
  return [...fleets].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    const qa = a.quorum.quorumLossDays ?? 999999;
    const qb = b.quorum.quorumLossDays ?? 999999;
    if (qa !== qb) return qa - qb;
    return b.totalValidators - a.totalValidators;
  });
}
