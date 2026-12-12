import { formatRunway } from "@/lib/acp77";

interface QuorumHeroDiagramProps {
  liveLowCount: number;
  liveTotalCount: number;
  spotlightName: string;
  spotlightLow: number;
  spotlightTotal: number;
  spotlightMinDays: number | null;
}

const RING_NODES = [
  { id: "N-01", angle: -155, draining: true },
  { id: "N-02", angle: -115, draining: true },
  { id: "N-03", angle: -72, draining: true },
  { id: "N-04", angle: -28, draining: false },
  { id: "N-05", angle: 18, draining: true },
  { id: "N-06", angle: 64, draining: false },
  { id: "N-07", angle: 112, draining: true },
  { id: "N-08", angle: 158, draining: false },
];

export function QuorumHeroDiagram({
  liveLowCount,
  liveTotalCount,
  spotlightName,
  spotlightLow,
  spotlightTotal,
  spotlightMinDays,
}: QuorumHeroDiagramProps) {
  const cx = 240;
  const cy = 148;
  const rx = 148;
  const ry = 76;

  const pctLow = liveTotalCount > 0 ? Math.round((liveLowCount / liveTotalCount) * 100) : 28;
  const activeSegments = 10;
  const redSegments = Math.max(1, Math.min(activeSegments, Math.round((pctLow / 100) * activeSegments)));

  return (
    <div className="relative rounded-[22px] border border-[#2a2f37] bg-[#f7f6f3] p-4 text-[var(--ink)] shadow-lg sm:p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow text-[var(--ink-faint)]">Illustration · ACP-77 quorum ring</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--accent)]">
          67% floor
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[480px]">
        <svg
          viewBox="0 0 480 295"
          className="h-auto w-full"
          role="img"
          aria-label="Illustration showing Avalanche L1 validators around a 67 percent quorum clock, highlighting nodes draining below 1 AVAX in red."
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

          <rect x="0" y="0" width="480" height="295" rx="14" fill="url(#qk-grid)" />

          {/* Tilted validator orbit */}
          <ellipse
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
            fill="none"
            stroke="#d4d1c7"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />

          {/* Spokes from each validator to the quorum clock hub */}
          {RING_NODES.map((n) => {
            const rad = (n.angle * Math.PI) / 180;
            const x = cx + rx * Math.cos(rad);
            const y = cy + ry * Math.sin(rad);
            return (
              <g key={n.id}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={x}
                  y2={y}
                  stroke={n.draining ? "#d93829" : "#9ba0a8"}
                  strokeOpacity={n.draining ? 0.55 : 0.35}
                  strokeWidth={n.draining ? 1.5 : 1}
                  strokeDasharray={n.draining ? "3 3" : undefined}
                />
              </g>
            );
          })}

          {/* Central 67% Quorum Clock Hub */}
          <circle cx={cx} cy={cy} r="44" fill="url(#hub-grad)" />
          <circle
            cx={cx}
            cy={cy}
            r="38"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="3"
          />
          <path
            d={`M ${cx} ${cy - 38} A 38 38 0 1 1 ${cx - 33} ${cy + 19}`}
            fill="none"
            stroke="#ff6252"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="13"
            fontFamily="var(--font-dm-mono), monospace"
            fontWeight="500"
          >
            67%
          </text>
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            fill="#a7adb7"
            fontSize="8.5"
            fontFamily="var(--font-dm-mono), monospace"
            letterSpacing="0.08em"
          >
            QUORUM CLOCK
          </text>

          {/* Validator spheres */}
          {RING_NODES.map((n) => {
            const rad = (n.angle * Math.PI) / 180;
            const x = cx + rx * Math.cos(rad);
            const y = cy + ry * Math.sin(rad);
            return (
              <g key={`sphere-${n.id}`}>
                {n.draining && (
                  <circle cx={x} cy={y} r="17" fill="#d93829" fillOpacity="0.12" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r="11.5"
                  fill={n.draining ? "url(#sphere-red)" : "url(#sphere-slate)"}
                />
              </g>
            );
          })}

          {/* Legend pills cleanly positioned in bottom corners */}
          <g transform="translate(18, 260)">
            <circle cx="6" cy="6" r="5" fill="url(#sphere-red)" />
            <text
              x="17"
              y="9.5"
              fill="#565a62"
              fontSize="9.5"
              fontFamily="var(--font-dm-mono), monospace"
            >
              DRAINING (&lt; 1 AVAX)
            </text>
          </g>
          <g transform="translate(310, 260)">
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
        </svg>
      </div>

      {/* Live metric cards anchored cleanly underneath SVG so nothing ever collides */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-3">
          <div className="eyebrow text-[var(--ink-faint)]">Live mainnet nodes &lt; 1 AVAX</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-[20px] font-medium tabular-nums text-[var(--accent)]">
              {liveLowCount}
            </span>
            <span className="font-mono text-[12px] text-[var(--ink-muted)]">
              of {liveTotalCount} active ({pctLow}%)
            </span>
          </div>
          <div className="mt-2 grid grid-cols-10 gap-1" aria-hidden>
            {Array.from({ length: activeSegments }).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full ${
                  idx < redSegments ? "bg-[var(--accent)]" : "bg-[#dcd9d0]"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-3">
          <div className="eyebrow text-[var(--ink-faint)]">Flagship L1 spotlight</div>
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
        </div>
      </div>
    </div>
  );
}
