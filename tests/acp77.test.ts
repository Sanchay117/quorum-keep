import { describe, expect, it } from "vitest";
import {
  BASE_DAILY_FEE_NAVAX,
  NANO_AVAX,
  buildL1FleetSummary,
  buildRefillPlan,
  simulateQuorumTimeline,
  sortFleetsByUrgency,
  type L1ValidatorRaw,
} from "../src/lib/acp77";

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);

function makeVal(id: string, weight: number, avax: number): L1ValidatorRaw {
  return {
    validationId: `val_${id}`,
    nodeId: `NodeID-${id}`,
    subnetId: "subnet_test",
    weight,
    remainingBalance: Math.round(avax * NANO_AVAX),
  };
}

describe("ACP-77 Quorum Keep engine", () => {
  it("computes exact weighted 67% quorum-loss timestamp as nodes deplete", () => {
    // 3 equal-weight validators (33.33% each).
    // Dropping #1 leaves 66.67% (< 67%) -> quorum breaks immediately when #1 hits 0!
    const vals = [
      makeVal("A", 100, 0.443333333), // 10 days at 1x
      makeVal("B", 100, 2.216666667), // 50 days
      makeVal("C", 100, 4.433333333), // 100 days
    ];
    const q = simulateQuorumTimeline(vals, 1, NOW);
    expect(q.activeWeightPctNow).toBe(100);
    expect(q.firstDropNodeId).toBe("NodeID-A");
    expect(q.quorumBreakerNodeId).toBe("NodeID-A");
    expect(q.quorumLossDays).toBeCloseTo(10, 1);
    expect(q.state).toBe("warning_lt_30d");
  });

  it("handles unequal validator weights properly (small node drop keeps quorum)", () => {
    // Weights: 10, 45, 45. Total = 100.
    // Dropping 10 leaves 90% (>= 67%). Dropping 45 leaves 45% (< 67%) -> quorum breaks at node B!
    const vals = [
      makeVal("small", 10, 0.044333333), // 1 day
      makeVal("big1", 45, 0.886666667), // 20 days
      makeVal("big2", 45, 4.433333333), // 100 days
    ];
    const q = simulateQuorumTimeline(vals, 1, NOW);
    expect(q.firstDropNodeId).toBe("NodeID-small");
    expect(q.quorumBreakerNodeId).toBe("NodeID-big1");
    expect(q.quorumLossDays).toBeCloseTo(20, 1);
  });

  it("detects partially dead L1s already below 67% quorum (e.g. CodeNekt 6/14 dead)", () => {
    const vals = [
      ...Array.from({ length: 6 }, (_, i) => makeVal(`dead${i}`, 100, 0)),
      ...Array.from({ length: 8 }, (_, i) => makeVal(`alive${i}`, 100, 4.0)),
    ];
    const q = simulateQuorumTimeline(vals, 1, NOW);
    expect(q.activeWeightPctNow).toBeCloseTo(57.14, 1);
    expect(q.state).toBe("below_quorum");
    expect(q.quorumLossDays).toBe(0);
  });

  it("scales burn rate under 2x and 5x fee surge stress tests", () => {
    const vals = [makeVal("A", 100, 1.33)]; // 30 days at 1x
    const q1 = simulateQuorumTimeline(vals, 1, NOW);
    const q2 = simulateQuorumTimeline(vals, 2, NOW);
    const q5 = simulateQuorumTimeline(vals, 5, NOW);
    expect(q1.quorumLossDays).toBeCloseTo(30, 1);
    expect(q2.quorumLossDays).toBeCloseTo(15, 1);
    expect(q5.quorumLossDays).toBeCloseTo(6, 1);
  });

  it("builds a permissionless batch refill plan that extends quorum survival and emits valid platform-cli commands", () => {
    const vals = [
      makeVal("A", 100, 0.007), // ~0.16 days (like Beam's lowest node!)
      makeVal("B", 100, 0.65), // ~14.7 days
      makeVal("C", 100, 5.0), // ~112.8 days (already healthy)
    ];
    const fleet = buildL1FleetSummary("subnet_beam", "beam", "mainnet", vals, 1, NOW);
    const plan = buildRefillPlan(fleet, vals, {
      triggerBelowDays: 30,
      targetRunwayDays: 60,
      feeMultiplier: 1,
      includeDead: false,
      avaxUsdPrice: 5.8,
      nowMs: NOW,
    });

    expect(plan.items).toHaveLength(2);
    expect(plan.items.map((i) => i.nodeId)).toEqual(["NodeID-A", "NodeID-B"]);
    expect(plan.beforeQuorum.quorumLossDays).toBeLessThan(1);
    expect(plan.afterQuorum.quorumLossDays).toBeGreaterThanOrEqual(60);
    expect(plan.quorumDaysGained).toBeGreaterThan(59);
    expect(plan.bashScript).toContain("platform-cli l1 increase-validator-balance --validation-id val_A");
    expect(plan.bashScript).toContain("--network mainnet");
    expect(plan.totalNanoAvax).toBe(
      plan.items.reduce((s, it) => s + it.topUpNanoAvax, 0),
    );
  });

  it("supports reviving inactive 0-AVAX validators when includeDead=true", () => {
    const vals = [
      makeVal("dead1", 100, 0),
      makeVal("alive1", 100, 3.0),
    ];
    const fleet = buildL1FleetSummary("subnet_x", "CodeNekt", "mainnet", vals, 1, NOW);
    const planNoDead = buildRefillPlan(fleet, vals, {
      triggerBelowDays: 30,
      targetRunwayDays: 60,
      includeDead: false,
      nowMs: NOW,
    });
    expect(planNoDead.items).toHaveLength(0);
    expect(planNoDead.afterQuorum.state).toBe("below_quorum");

    const planRevive = buildRefillPlan(fleet, vals, {
      triggerBelowDays: 30,
      targetRunwayDays: 60,
      includeDead: true,
      nowMs: NOW,
    });
    expect(planRevive.items).toHaveLength(1);
    expect(planRevive.items[0].topUpAvax).toBeCloseTo((60 * BASE_DAILY_FEE_NAVAX) / NANO_AVAX, 2);
    expect(planRevive.afterQuorum.activeWeightPctNow).toBe(100);
    expect(planRevive.afterQuorum.state).toBe("stable");
  });

  it("sorts fleets by operational urgency: partially dead -> critical -> warning -> stable -> fully dead", () => {
    const deadFleet = buildL1FleetSummary("s_dead", "coqnet", "mainnet", [makeVal("1", 100, 0)], 1, NOW);
    const critFleet = buildL1FleetSummary("s_crit", "beam", "mainnet", [makeVal("2", 100, 0.01)], 1, NOW);
    const okFleet = buildL1FleetSummary("s_ok", "Henesys", "mainnet", [makeVal("3", 100, 5.0)], 1, NOW);
    const partialFleet = buildL1FleetSummary(
      "s_part",
      "CodeNekt",
      "mainnet",
      [makeVal("4", 100, 0), makeVal("5", 100, 4.0)],
      1,
      NOW,
    );
    const sorted = sortFleetsByUrgency([deadFleet, okFleet, critFleet, partialFleet]);
    expect(sorted.map((f) => f.name)).toEqual(["CodeNekt", "beam", "Henesys", "coqnet"]);
  });
});
