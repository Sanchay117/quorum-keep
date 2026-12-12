"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw, Sparkles } from "lucide-react";
import { formatRunway } from "@/lib/acp77";

interface QuorumHeroDiagramProps {
  liveLowCount: number;
  liveTotalCount: number;
  spotlightName: string;
  spotlightSubnetId?: string;
  spotlightLow: number;
  spotlightTotal: number;
  spotlightMinDays: number | null;
}

const RING_NODES = [
  { id: "N-01", angle: -155, draining: true, avax: "0.007", runway: "3.8h", delay: "0s" },
  { id: "N-02", angle: -115, draining: true, avax: "0.354", runway: "7.6d", delay: "0.4s" },
  { id: "N-03", angle: -72, draining: true, avax: "0.468", runway: "10.6d", delay: "0.8s" },
  { id: "N-04", angle: -28, draining: false, avax: "4.530", runway: "102d", delay: "0s" },
  { id: "N-05", angle: 18, draining: true, avax: "0.612", runway: "13.8d", delay: "1.2s" },
  { id: "N-06", angle: 64, draining: false, avax: "3.180", runway: "71.7d", delay: "0s" },
  { id: "N-07", angle: 112, draining: true, avax: "0.241", runway: "5.4d", delay: "1.6s" },
  { id: "N-08", angle: 158, draining: false, avax: "6.040", runway: "136d", delay: "0s" },
];

const DIAL_TICKS = Array.from({ length: 36 }, (_, idx) => idx * 10);

export function QuorumHeroDiagram({
  liveLowCount,
  liveTotalCount,
  spotlightName,
  spotlightSubnetId,
  spotlightLow,
  spotlightTotal,
  spotlightMinDays,
}: QuorumHeroDiagramProps) {
  const [simulatedRefill, setSimulatedRefill] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const cx = 240;
  const cy = 144;
  const rx = 148;
  const ry = 74;

  const pctLow = liveTotalCount > 0 ? Math.round((liveLowCount / liveTotalCount) * 100) : 28;
  const activeSegments = 10;
  const redSegments = Math.max(1, Math.min(activeSegments, Math.round((pctLow / 100) * activeSegments)));

  const hoveredNode = RING_NODES.find((n) => n.id === hoveredId) ?? null;

  // Arc math for central hub ring (r = 38, circumference = 238.76)
  const ringR = 38;
  const ringCirc = 2 * Math.PI * ringR;
  const arcFill = simulatedRefill ? 1.0 : 0.67;
  const arcDashoffset = ringCirc * (1 - arcFill);

  return (
    <div className="relative rounded-[22px] border border-[#2a2f37] bg-[#f7f6f3] p-4 text-[var(--ink)] shadow-lg sm:p-5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full transition-colors duration-300 ${
              simulatedRefill ? "bg-[var(--ok)]" : "dot-live bg-[var(--accent)]"
            }`}
          />
          <span className="eyebrow text-[var(--ink-faint)]">ACP-77 quorum ring</span>
        </div>

        <button
          type="button"
          onClick={() => setSimulatedRefill((prev) => !prev)}
          className={`btn-tactile inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${
            simulatedRefill
              ? "border-[#bfe3ce] bg-[var(--ok-soft)] text-[var(--ok)]"
              : "border-[#f3c6c1] bg-[var(--accent-soft)] text-[var(--accent)] hover:border-[var(--accent)]"
          }`}
        >
          {simulatedRefill ? (
            <>
              <RotateCcw className="h-3 w-3" /> Reset live drain
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3" /> Preview batch refill
            </>
          )}
        </button>
      </div>

      <div className="relative mx-auto w-full max-w-[480px]">
        <svg
          viewBox="0 0 480 296"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Interactive illustration showing Avalanche L1 validators around a 67 percent quorum clock, highlighting nodes draining below 1 AVAX and how batch refill restores runway."
        >
          <defs>
            <pattern id="qk-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e4e2da" strokeWidth="0.7" />
            </pattern>
            <radialGradient id="sphere-red" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#ff8a7c" />
              <stop offset="55%" stopColor="#d93829" />
              <stop offset="100%" stopColor="#8c1c12" />
            </radialGradient>
            <radialGradient id="sphere-ok" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#6be0a3" />
              <stop offset="55%" stopColor="#157f4b" />
              <stop offset="100%" stopColor="#0c4c2c" />
            </radialGradient>
            <radialGradient id="sphere-slate" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#9aa1ad" />
              <stop offset="55%" stopColor="#585e68" />
              <stop offset="100%" stopColor="#262a31" />
            </radialGradient>
            <radialGradient id="hub-grad" cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#2e333c" />
              <stop offset="100%" stopColor="#141619" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="480" height="296" rx="14" fill="url(#qk-grid)" />

          {/* Tilted validator orbit */}
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke={simulatedRefill ? "#bfe3ce" : "#d4d1c7"}
            strokeWidth="1.25"
            strokeDasharray="4 4"
            style={{ transition: "stroke 400ms ease" }}
          />

          {/* Slow-rotating precision bezel ticks around hub */}
          <g className="svg-dial-spin">
            {DIAL_TICKS.map((deg) => {
              const r1 = 50;
              const r2 = deg % 30 === 0 ? 55 : 52.5;
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={cx + r1 * Math.cos(rad)}
                  y1={cy + r1 * Math.sin(rad)}
                  x2={cx + r2 * Math.cos(rad)}
                  y2={cy + r2 * Math.sin(rad)}
                  stroke={deg % 90 === 0 ? "#848993" : "#cbc8be"}
                  strokeWidth={deg % 30 === 0 ? "1.2" : "0.8"}
                />
              );
            })}
          </g>

          {/* Spokes from each validator to the quorum clock hub */}
          {RING_NODES.map((n) => {
            const rad = (n.angle * Math.PI) / 180;
            const x = cx + rx * Math.cos(rad);
            const y = cy + ry * Math.sin(rad);
            const isDraining = n.draining && !simulatedRefill;
            const isRescued = n.draining && simulatedRefill;
            const isHovered = hoveredId === n.id;

            return (
              <g key={n.id}>
                <line
                  x1={x}
                  y1={y}
                  x2={cx}
                  y2={cy}
                  stroke={isDraining ? "#d93829" : isRescued ? "#157f4b" : "#9ba0a8"}
                  strokeOpacity={isHovered ? 0.95 : isDraining ? 0.62 : isRescued ? 0.55 : 0.32}
                  strokeWidth={isHovered ? 2.2 : isDraining ? 1.5 : 1.1}
                  strokeDasharray={isDraining ? "4 4" : undefined}
                  className={isDraining ? "svg-drain-flow" : undefined}
                  style={{ transition: "stroke 350ms ease, stroke-opacity 200ms ease, stroke-width 200ms ease" }}
                />
              </g>
            );
          })}

          {/* Central 67% Quorum Clock Hub */}
          <circle cx={cx} cy={cy} r="44" fill="url(#hub-grad)" />
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="3"
          />
          <circle
            cx={cx}
            cy={cy}
            r={ringR}
            fill="none"
            stroke={simulatedRefill ? "#39c27d" : "#ff6252"}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={arcDashoffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{
              transition: "stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1), stroke 400ms ease",
            }}
          />
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="13.5"
            fontFamily="var(--font-dm-mono), monospace"
            fontWeight="500"
          >
            {simulatedRefill ? "100%" : "67%"}
          </text>
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            fill={simulatedRefill ? "#8be8b8" : "#a7adb7"}
            fontSize="8.2"
            fontFamily="var(--font-dm-mono), monospace"
            letterSpacing="0.08em"
          >
            {simulatedRefill ? "60D RESCUED" : "QUORUM CLOCK"}
          </text>

          {/* Interactive Validator spheres */}
          {RING_NODES.map((n) => {
            const rad = (n.angle * Math.PI) / 180;
            const x = cx + rx * Math.cos(rad);
            const y = cy + ry * Math.sin(rad);
            const isDraining = n.draining && !simulatedRefill;
            const isRescued = n.draining && simulatedRefill;
            const isHovered = hoveredId === n.id;

            return (
              <g
                key={`sphere-${n.id}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(n.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === n.id ? null : prev))}
              >
                {isDraining && (
                  <>
                    <circle
                      cx={x}
                      cy={y}
                      r="17"
                      fill="#d93829"
                      fillOpacity="0.14"
                      className="svg-beacon"
                      style={{ animationDelay: n.delay }}
                    />
                    <circle cx={x} cy={y} r="15.5" fill="#d93829" fillOpacity="0.09" />
                  </>
                )}
                {isRescued && (
                  <circle cx={x} cy={y} r="16" fill="#157f4b" fillOpacity="0.13" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 13.5 : 11.5}
                  fill={
                    isDraining
                      ? "url(#sphere-red)"
                      : isRescued
                        ? "url(#sphere-ok)"
                        : "url(#sphere-slate)"
                  }
                  style={{ transition: "r 180ms ease" }}
                />
                <circle cx={x} cy={y} r="18" fill="transparent" />
              </g>
            );
          })}

          {/* Bottom live legend or hovered validator readout */}
          {hoveredNode ? (
            <g transform="translate(88, 254)">
              <rect
                x="0"
                y="0"
                width="304"
                height="26"
                rx="13"
                fill="#141619"
              />
              <text
                x="152"
                y="16.5"
                textAnchor="middle"
                fill="#f6f5f2"
                fontSize="9.8"
                fontFamily="var(--font-dm-mono), monospace"
              >
                {hoveredNode.id} ·{" "}
                {hoveredNode.draining && simulatedRefill
                  ? "+2.66 AVAX TOP-UP -> 60d RUNWAY"
                  : `${hoveredNode.avax} AVAX · ${hoveredNode.runway} LEFT`}
              </text>
            </g>
          ) : (
            <>
              <g transform="translate(18, 260)">
                <circle
                  cx="6"
                  cy="6"
                  r="5"
                  fill={simulatedRefill ? "url(#sphere-ok)" : "url(#sphere-red)"}
                />
                <text
                  x="17"
                  y="9.5"
                  fill="#565a62"
                  fontSize="9.5"
                  fontFamily="var(--font-dm-mono), monospace"
                >
                  {simulatedRefill ? "REFILLED (60D TARGET)" : "DRAINING (< 1 AVAX)"}
                </text>
              </g>
              <g transform="translate(306, 260)">
                <circle cx="6" cy="6" r="5" fill="url(#sphere-slate)" />
                <text
                  x="17"
                  y="9.5"
                  fill="#565a62"
                  fontSize="9.5"
                  fontFamily="var(--font-dm-mono), monospace"
                >
                  FUNDED (&gt;= 1 AVAX)
                </text>
              </g>
            </>
          )}
        </svg>
      </div>

      {/* Live metric cards anchored cleanly underneath SVG */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-3 transition-colors duration-300">
          <div className="eyebrow text-[var(--ink-faint)]">
            {simulatedRefill ? "After batch refill preview" : "Live mainnet nodes < 1 AVAX"}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`font-mono text-[20px] font-medium tabular-nums transition-colors duration-300 ${
                simulatedRefill ? "text-[var(--ok)]" : "text-[var(--accent)]"
              }`}
            >
              {simulatedRefill ? 0 : liveLowCount}
            </span>
            <span className="font-mono text-[12px] text-[var(--ink-muted)]">
              {simulatedRefill
                ? `of ${liveTotalCount} active (100% funded)`
                : `of ${liveTotalCount} active (${pctLow}%)`}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden>
            {Array.from({ length: activeSegments }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-colors duration-300 ${
                  simulatedRefill
                    ? "bg-[var(--ok)]"
                    : idx < redSegments
                      ? "bg-[var(--accent)]"
                      : "bg-[#dcd9d0]"
                }`}
                style={{ transitionDelay: `${idx * 24}ms` }}
              />
            ))}
          </div>
        </div>

        <Link
          href={
            spotlightSubnetId
              ? `/l1/${encodeURIComponent(spotlightSubnetId)}?net=mainnet`
              : "/#fleets"
          }
          className="group rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-3 transition-colors duration-200 hover:border-[var(--ink)]"
        >
          <div className="flex items-center justify-between">
            <span className="eyebrow text-[var(--ink-faint)]">Flagship L1 spotlight</span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-faint)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--ink)]" />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="truncate font-mono text-[15px] font-medium text-[var(--ink)]">
              {spotlightName}
            </span>
            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent)]">
              {formatRunway(spotlightMinDays)} min
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
            {spotlightLow} of {spotlightTotal} validators under 1 AVAX
          </p>
        </Link>
      </div>
    </div>
  );
}
