"use client";

import { useState, type MouseEvent } from "react";
import { formatRunway, type QuorumTimeline } from "@/lib/acp77";

interface QuorumSurvivalChartProps {
  before: QuorumTimeline;
  after?: QuorumTimeline;
  totalValidators: number;
}

type ChartMetric = "weight" | "nodes";

function pctAtStep(
  step: QuorumTimeline["steps"][number],
  metric: ChartMetric,
  totalValidators: number,
): number {
  return metric === "weight"
    ? step.activeWeightPct
    : totalValidators > 0
      ? (step.activeCount / totalValidators) * 100
      : 0;
}

function evaluatePctAtDay(
  timeline: QuorumTimeline,
  day: number,
  metric: ChartMetric,
  totalValidators: number,
): number {
  if (timeline.steps.length === 0) return 0;
  let value = pctAtStep(timeline.steps[0], metric, totalValidators);
  for (const s of timeline.steps) {
    if (s.atDays <= day) {
      value = pctAtStep(s, metric, totalValidators);
    } else {
      break;
    }
  }
  return value;
}

function buildStepPaths(
  timeline: QuorumTimeline,
  maxDays: number,
  metric: ChartMetric,
  totalValidators: number,
  xOf: (d: number) => number,
  yOf: (pct: number) => number,
): { line: string; area: string } {
  const pts: Array<{ d: number; pct: number }> = [];
  for (const s of timeline.steps) {
    if (s.atDays <= maxDays) {
      pts.push({ d: s.atDays, pct: pctAtStep(s, metric, totalValidators) });
    }
  }
  if (pts.length === 0) return { line: "", area: "" };

  const startX = xOf(pts[0].d).toFixed(1);
  const startY = yOf(pts[0].pct).toFixed(1);
  let line = `M ${startX} ${startY}`;
  let prevPct = pts[0].pct;

  for (let i = 1; i < pts.length; i++) {
    const cur = pts[i];
    line += ` L ${xOf(cur.d).toFixed(1)} ${yOf(prevPct).toFixed(1)}`;
    line += ` L ${xOf(cur.d).toFixed(1)} ${yOf(cur.pct).toFixed(1)}`;
    prevPct = cur.pct;
  }

  const endX = xOf(maxDays).toFixed(1);
  const baseY = yOf(0).toFixed(1);
  line += ` L ${endX} ${yOf(prevPct).toFixed(1)}`;
  const area = `${line} L ${endX} ${baseY} L ${startX} ${baseY} Z`;

  return { line, area };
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
  const [hoverDay, setHoverDay] = useState<number | null>(null);

  const width = 640;
  const height = 228;
  const padL = 46;
  const padR = 18;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xOf = (day: number) => padL + (Math.min(horizonDays, Math.max(0, day)) / horizonDays) * innerW;
  const yOf = (pct: number) => padT + ((100 - Math.min(100, Math.max(0, pct))) / 100) * innerH;

  const beforePaths = buildStepPaths(before, horizonDays, metric, totalValidators, xOf, yOf);
  const afterPaths = after
    ? buildStepPaths(after, horizonDays, metric, totalValidators, xOf, yOf)
    : { line: "", area: "" };

  const y67 = yOf(67);
  const xTicks =
    horizonDays === 30
      ? [0, 5, 10, 15, 20, 25, 30]
      : horizonDays === 365
        ? [0, 60, 120, 180, 240, 300, 365]
        : [0, 15, 30, 45, 60, 75, 90];

  const handleMouseMove = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    if (svgX < padL || svgX > width - padR) {
      setHoverDay(null);
      return;
    }
    const day = ((svgX - padL) / innerW) * horizonDays;
    setHoverDay(Math.max(0, Math.min(horizonDays, day)));
  };

  const hoverBeforePct =
    hoverDay !== null ? evaluatePctAtDay(before, hoverDay, metric, totalValidators) : null;
  const hoverAfterPct =
    hoverDay !== null && after ? evaluatePctAtDay(after, hoverDay, metric, totalValidators) : null;

  const cliffInView =
    metric === "weight" &&
    before.quorumLossDays !== null &&
    before.quorumLossDays >= 0 &&
    before.quorumLossDays <= horizonDays;

  const cliffX = cliffInView && before.quorumLossDays !== null ? xOf(before.quorumLossDays) : 0;
  const cliffLabelRight = cliffX > width - 120;

  return (
    <div className="card-paper w-full overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="eyebrow text-[var(--ink-faint)]">
            {metric === "weight" ? "Weighted consensus survival curve" : "Active validator count curve"}
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {metric === "weight"
              ? `Active consensus weight (%) over ${horizonDays}d vs Avalanche's 67% floor. Hover chart to scrub.`
              : `Share of active validator nodes (%) remaining over ${horizonDays}d. Hover chart to scrub.`}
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
                className={`rounded-full px-2.5 py-1 transition-all duration-200 ${
                  metric === opt.id
                    ? "bg-[var(--dark-panel)] text-white shadow-xs"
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
                className={`rounded-full px-2 py-1 transition-all duration-200 ${
                  horizonDays === h
                    ? "bg-[var(--ink)] text-white shadow-xs"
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
        className="h-auto w-full cursor-crosshair select-none"
        role="img"
        aria-label="Interactive step chart of active validator consensus weight or node count percentage over time"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverDay(null)}
      >
        <defs>
          <linearGradient id="qk-before-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d93829" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#d93829" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="qk-after-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#157f4b" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#157f4b" stopOpacity="0.01" />
          </linearGradient>
        </defs>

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
              fillOpacity="0.045"
            />
            <line
              x1={padL}
              y1={y67}
              x2={width - padR}
              y2={y67}
              stroke="#d93829"
              strokeOpacity="0.7"
              strokeWidth="1.25"
              strokeDasharray="5 4"
            />
            <text
              x={width - padR - 4}
              y={y67 - 5}
              textAnchor="end"
              fill="#d93829"
              fontSize="9.5"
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

        {/* Soft gradient area fills */}
        {afterPaths.area && <path d={afterPaths.area} fill="url(#qk-after-fill)" />}
        {beforePaths.area && <path d={beforePaths.area} fill="url(#qk-before-fill)" />}

        {/* Animated step curves */}
        {beforePaths.line && (
          <path
            key={`before-${metric}-${horizonDays}`}
            d={beforePaths.line}
            fill="none"
            stroke="#d93829"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="svg-chart-draw"
          />
        )}

        {afterPaths.line && (
          <path
            key={`after-${metric}-${horizonDays}`}
            d={afterPaths.line}
            fill="none"
            stroke="#157f4b"
            strokeWidth="2.5"
            strokeDasharray="6 3"
            strokeLinejoin="round"
          />
        )}

        {/* Pulsing quorum-loss cliff beacon */}
        {cliffInView && before.quorumLossDays !== null && (
          <g>
            <circle cx={cliffX} cy={y67} r="9" fill="#d93829" fillOpacity="0.24" className="svg-beacon" />
            <circle cx={cliffX} cy={y67} r="4.5" fill="#d93829" stroke="#fbfaf7" strokeWidth="1.5" />
            {hoverDay === null && (
              <g transform={`translate(${cliffLabelRight ? cliffX - 88 : cliffX + 10}, ${y67 - 22})`}>
                <rect x="0" y="0" width="78" height="18" rx="9" fill="#d93829" />
                <text
                  x="39"
                  y="12"
                  textAnchor="middle"
                  fill="#fbfaf7"
                  fontSize="9"
                  fontFamily="var(--font-dm-mono), monospace"
                >
                  {formatRunway(before.quorumLossDays)} CLIFF
                </text>
              </g>
            )}
          </g>
        )}

        {/* Interactive hover crosshair */}
        {hoverDay !== null && hoverBeforePct !== null && (
          <g pointerEvents="none">
            <line
              x1={xOf(hoverDay)}
              y1={padT}
              x2={xOf(hoverDay)}
              y2={height - padB}
              stroke="#141517"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={xOf(hoverDay)}
              cy={yOf(hoverBeforePct)}
              r="4.5"
              fill="#d93829"
              stroke="#fbfaf7"
              strokeWidth="2"
            />
            {hoverAfterPct !== null && (
              <circle
                cx={xOf(hoverDay)}
                cy={yOf(hoverAfterPct)}
                r="4.5"
                fill="#157f4b"
                stroke="#fbfaf7"
                strokeWidth="2"
              />
            )}
          </g>
        )}
      </svg>

      {/* Legend + Live Scrub Telemetry Readout */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" /> Current runway
          </span>
          {after && (
            <span className="inline-flex items-center gap-1.5 text-[var(--ok)]">
              <span className="h-2 w-2 rounded-full bg-[var(--ok)]" /> After batch refill
            </span>
          )}
        </div>

        {hoverDay !== null && hoverBeforePct !== null ? (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--ground)] px-2.5 py-0.5 text-[11px] tabular-nums text-[var(--ink)]">
            <span className="text-[var(--ink-faint)]">Day {hoverDay.toFixed(1)}</span>
            <span className="text-[var(--accent)]">Now {hoverBeforePct.toFixed(1)}%</span>
            {hoverAfterPct !== null && (
              <span className="text-[var(--ok)]">
                Refill {hoverAfterPct.toFixed(1)}%
              </span>
            )}
          </div>
        ) : (
          <span className="text-[10px] text-[var(--ink-faint)]">Move pointer across curve to inspect</span>
        )}
      </div>
    </div>
  );
}
