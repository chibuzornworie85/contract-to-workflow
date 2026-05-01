import { useRef, useState } from "react";
import type { LeverageAnalysis } from "@/types/contract";
import { Card } from "@/components/ui/card";

interface LeverageTrajectoryProps {
  analysis: LeverageAnalysis;
}

const LEVEL_TO_VALUE: Record<string, number> = {
  HIGH: 90,
  "MEDIUM-HIGH": 70,
  MEDIUM: 50,
  "MEDIUM-LOW": 30,
  LOW: 15,
};

const W = 600;
const H = 200;
const padL = 50;
const padR = 60;
const padT = 18;
const padB = 36;
const plotW = W - padL - padR;
const plotH = H - padT - padB;

/**
 * Two lines on the same axis: leverage (declining as work piles up) and
 * exposure (rising). Hover any phase position to see the engine's reasoning
 * + recommended action for that phase.
 */
export function LeverageTrajectory({ analysis }: LeverageTrajectoryProps) {
  const points = analysis.leverage_points;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (points.length < 2) return null;

  const x = (i: number) => padL + (i / (points.length - 1)) * plotW;
  const y = (v: number) => padT + plotH - (v / 100) * plotH;

  const leverageY = points.map((p) => LEVEL_TO_VALUE[p.leverage.toUpperCase()] ?? 50);
  const exposureY = points.map((_, i) => Math.min(95, 10 + (i / Math.max(1, points.length - 1)) * 85));

  const leveragePath = leverageY.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(v)}`).join(" ");
  const exposurePath = exposureY.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(v)}`).join(" ");

  let crossIndex = -1;
  for (let i = 1; i < points.length; i++) {
    if (exposureY[i]! >= leverageY[i]! && exposureY[i - 1]! < leverageY[i - 1]!) {
      crossIndex = i;
      break;
    }
  }

  const yTicks = [
    { v: 90, label: "HIGH" },
    { v: 50, label: "MED" },
    { v: 15, label: "LOW" },
  ];

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const userX = ((e.clientX - rect.left) / rect.width) * W;
    if (userX < padL - 12 || userX > W - padR + 12) {
      setHoverIndex(null);
      return;
    }
    let nearest = 0;
    let best = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(x(i) - userX);
      if (d < best) {
        best = d;
        nearest = i;
      }
    }
    setHoverIndex(nearest);
  }

  function handleMouseLeave() {
    setHoverIndex(null);
  }

  const hoverPoint = hoverIndex !== null ? points[hoverIndex] : null;
  const hoverX = hoverIndex !== null ? x(hoverIndex) : 0;

  return (
    <Card className="bg-white p-5 ring-s200 shadow-soft">
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            Leverage
          </div>
          <h4 className="font-display text-xl font-bold text-ink">Leverage trajectory</h4>
        </div>
        {hoverPoint && (
          <div className="rounded-md bg-ink px-2 py-1 font-mono text-[10px] text-white">
            {hoverPoint.phase}
          </div>
        )}
      </header>
      <p className="-mt-1 mb-3 text-[12px] text-ink-soft">
        {analysis.description ??
          "Your negotiating power over time vs. financial exposure. Hover a phase for the engine's reasoning + action."}
      </p>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full cursor-crosshair touch-none"
          role="img"
          aria-label="Leverage trajectory chart"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {yTicks.map((t) => (
            <g key={t.label}>
              <line x1={padL} x2={W - padR} y1={y(t.v)} y2={y(t.v)} stroke="var(--color-s200)" strokeWidth="1" strokeDasharray="2 3" />
              <text x={padL - 6} y={y(t.v) + 3} textAnchor="end" className="fill-ink-faint text-[9px] font-mono">
                {t.label}
              </text>
            </g>
          ))}

          {points.map((_, i) =>
            i > 0 && i < points.length - 1 ? (
              <line key={`v-${i}`} x1={x(i)} x2={x(i)} y1={padT} y2={H - padB} stroke="var(--color-s100)" strokeWidth="1" strokeDasharray="1 3" />
            ) : null,
          )}

          <path d={leveragePath} fill="none" stroke="var(--color-brand-500)" strokeWidth="2" strokeLinecap="round" />
          {leverageY.map((v, i) => (
            <circle key={`L-${i}`} cx={x(i)} cy={y(v)} r="3" fill="var(--color-brand-500)" />
          ))}

          <path d={exposurePath} fill="none" stroke="var(--color-caution-500)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 3" />
          {exposureY.map((v, i) => (
            <circle key={`E-${i}`} cx={x(i)} cy={y(v)} r="3" fill="var(--color-caution-500)" />
          ))}

          {crossIndex > -1 && (
            <g>
              <circle cx={x(crossIndex)} cy={y(leverageY[crossIndex]!)} r="6" fill="none" stroke="var(--color-danger-500)" strokeWidth="2" />
              <text x={x(crossIndex)} y={y(leverageY[crossIndex]!) - 12} textAnchor="middle" className="fill-danger-500 text-[9px] font-bold">
                × crossover
              </text>
            </g>
          )}

          <text x={W - padR + 4} y={y(leverageY[leverageY.length - 1]!) + 3} className="fill-brand-500 text-[10px] font-semibold">
            Leverage
          </text>
          <text x={W - padR + 4} y={y(exposureY[exposureY.length - 1]!) + 3} className="fill-caution-700 text-[10px] font-semibold">
            Exposure
          </text>

          {points.map((p, i) => (
            <text key={`p-${i}`} x={x(i)} y={H - padB + 14} textAnchor="middle" className="fill-ink-faint text-[9px]">
              {shortPhase(p.phase)}
            </text>
          ))}

          {/* Hover crosshair + emphasized circles */}
          {hoverIndex !== null && (
            <g pointerEvents="none">
              <line
                x1={hoverX} x2={hoverX} y1={padT} y2={H - padB}
                stroke="var(--color-ink)" strokeWidth="1" strokeDasharray="3 3" opacity="0.4"
              />
              <circle cx={hoverX} cy={y(leverageY[hoverIndex]!)} r="6" fill="none" stroke="var(--color-brand-500)" strokeWidth="2" />
              <circle cx={hoverX} cy={y(exposureY[hoverIndex]!)} r="6" fill="none" stroke="var(--color-caution-500)" strokeWidth="2" />
            </g>
          )}
        </svg>

        {hoverPoint && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-s200 bg-white p-3 shadow-card"
            style={{
              left: `${(hoverX / W) * 100}%`,
              top: "8%",
              minWidth: "260px",
              maxWidth: "320px",
            }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">
              {hoverPoint.phase} · {hoverPoint.leverage}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-snug text-ink-soft">
              {hoverPoint.reason}
            </p>
            <div className="mt-2 rounded-md border border-success-100 bg-success-50/60 p-2 text-[11px] leading-snug text-ink-soft">
              <b className="font-bold uppercase tracking-wider text-success-500">Action — </b>
              {hoverPoint.action}
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <Legend color="bg-brand-500" label="Leverage" />
        <Legend color="bg-caution-500" label="Exposure" dashed />
      </div>
    </Card>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-0.5 w-4 ${color} ${dashed ? "border-y border-y-caution-500 border-dashed bg-transparent" : ""}`} />
      {label}
    </span>
  );
}

function shortPhase(p: string): string {
  if (/^pre/i.test(p)) return "Pre-sign";
  const wk = p.match(/Week\s*(\d+)/i);
  if (wk) return `W${wk[1]}`;
  if (/post.delivery/i.test(p)) return "Now";
  if (p.length > 12) return p.slice(0, 12) + "…";
  return p;
}
