"use client";

import { useState } from "react";
import type { QuorumTimeline } from "@/lib/acp77";

interface QuorumSurvivalChartProps {
  before: QuorumTimeline;
  after?: QuorumTimeline;
  totalValidators: number;
}

type ChartMetric = "weight" | "nodes";

function buildStepPath(
  timeline: QuorumTimeline,
  maxDays: number,
  metric: ChartMetric,
  totalValidators: number,
  xOf: (d: number) => number,
  yOf: (pct: number) => number,
): string {
  const pctOf = (s: QuorumTimeline["steps"][number]) =>
    metric === "weight"
      ? s.activeWeightPct
      : totalValidators > 0
        ? (s.activeCount / totalValidators) * 100
        : 0;

  const pts: Array<{ d: number; pct: number }> = [];
  for (const s of timeline.steps) {
    if (s.atDays <= maxDays) {
      pts.push({ d: s.atDays, pct: pctOf(s) });
    }
  }
  if (pts.length === 0) return "";

  let d = `M ${xOf(pts[0].d).toFixed(1)} ${yOf(pts[0].pct).toFixed(1)}`;
  let prevPct = pts[0].pct;
  for (let i = 1; i < pts.length; i++) {
    const cur = pts[i];
    d += ` L ${xOf(cur.d).toFixed(1)} ${yOf(prevPct).toFixed(1)}`;
    d += ` L ${xOf(cur.d).toFixed(1)} ${yOf(cur.pct).toFixed(1)}`;
    prevPct = cur.pct;
  }
  d += ` L ${xOf(maxDays).toFixed(1)} ${yOf(prevPct).toFixed(1)}`;
  return d;
}

export function QuorumSurvivalChart({
  before,
  after,
  totalValidators,
}: QuorumSurvivalChartProps) {
  const defaultHorizon =
    before.quorumLossDays !== null && before.quorumLossDays > 90 && before.quorumLossDays <= 365
      ? 365
      : 90;
  const [horizonDays, setHorizonDays] = useState<number>(defaultHorizon);
  const [metric, setMetric] = useState<ChartMetric>("weight");

  const width = 640;
  const height = 220;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xOf = (day: number) => padL + (Math.min(horizonDays, Math.max(0, day)) / horizonDays) * innerW;
  const yOf = (pct: number) => padT + ((100 - Math.min(100, Math.max(0, pct))) / 100) * innerH;

  const beforePath = buildStepPath(before, horizonDays, metric, totalValidators, xOf, yOf);
  const afterPath = after
    ? buildStepPath(after, horizonDays, metric, totalValidators, xOf, yOf)
    : "";
  const y67 = yOf(67);
  const xTicks =
    horizonDays === 30
      ? [0, 5, 10, 15, 20, 25, 30]
      : horizonDays === 365
        ? [0, 60, 120, 180, 240, 300, 365]
        : [0, 15, 30, 45, 60, 75, 90];

  return (
    <div className="w-full overflow-hidden rounded-[18px] border border-[var(--hairline)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="eyebrow text-[var(--ink-faint)]">
            {metric === "weight" ? "Weighted consensus survival curve" : "Active validator count curve"}
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {metric === "weight"
              ? `Active consensus weight (%) over ${horizonDays}d vs Avalanche's 67% quorum floor.`
              : `Share of active validator nodes (%) remaining over ${horizonDays}d (shows decentralization drops).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--ground)] p-0.5">
            {(
              [
                { id: "weight", label: "Weight %" },
                { id: "nodes", label: "Nodes %" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  metric === opt.id
                    ? "bg-[var(--dark-panel)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--ground)] p-0.5">
            {[30, 90, 365].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonDays(h)}
                className={`rounded-full px-2 py-1 transition-colors ${
                  horizonDays === h
                    ? "bg-[var(--ink)] text-white"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {h}d
              </button>
            ))}
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Step chart of active validator consensus weight or node count percentage over time"
      >
        {[0, 25, 50, 75, 100].map((pct) => (
          <g key={pct}>
            <line
              x1={padL}
              y1={yOf(pct)}
              x2={width - padR}
              y2={yOf(pct)}
              stroke="#ebe9e2"
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={yOf(pct) + 3.5}
              textAnchor="end"
              fill="#848993"
              fontSize="10"
              fontFamily="var(--font-dm-mono), monospace"
            >
              {pct}%
            </text>
          </g>
        ))}

        {metric === "weight" && (
          <>
            <rect
              x={padL}
              y={y67}
              width={innerW}
              height={height - padB - y67}
              fill="#d93829"
              fillOpacity="0.05"
            />
            <line
              x1={padL}
              y1={y67}
              x2={width - padR}
              y2={y67}
              stroke="#d93829"
              strokeWidth="1.25"
              strokeDasharray="5 4"
            />
            <text
              x={width - padR - 4}
              y={y67 - 5}
              textAnchor="end"
              fill="#d93829"
              fontSize="10"
              fontFamily="var(--font-dm-mono), monospace"
            >
              67% QUORUM FLOOR
            </text>
          </>
        )}

        {xTicks.map((day) => (
          <g key={day}>
            <line
              x1={xOf(day)}
              y1={height - padB}
              x2={xOf(day)}
              y2={height - padB + 4}
              stroke="#cbc8be"
            />
            <text
              x={xOf(day)}
              y={height - padB + 17}
              textAnchor="middle"
              fill="#848993"
              fontSize="10"
              fontFamily="var(--font-dm-mono), monospace"
            >
              {day}d
            </text>
          </g>
        ))}

        {beforePath && (
          <path
            d={beforePath}
            fill="none"
            stroke="#d93829"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        )}

        {afterPath && (
          <path
            d={afterPath}
            fill="none"
            stroke="#157f4b"
            strokeWidth="2.4"
            strokeDasharray="6 3"
            strokeLinejoin="round"
          />
        )}

        {metric === "weight" &&
          before.quorumLossDays !== null &&
          before.quorumLossDays <= horizonDays && (
            <circle
              cx={xOf(before.quorumLossDays)}
              cy={y67}
              r="4.5"
              fill="#d93829"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          )}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-4 font-mono text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
          <span className="h-2 w-2 rounded-full bg-[var(--accent)]" /> Current runway
        </span>
        {after && (
          <span className="inline-flex items-center gap-1.5 text-[var(--ok)]">
            <span className="h-2 w-2 rounded-full bg-[var(--ok)]" /> After batch refill
          </span>
        )}
      </div>
    </div>
  );
}
