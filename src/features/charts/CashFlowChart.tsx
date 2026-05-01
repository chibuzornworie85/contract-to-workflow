import { useMemo, useRef, useState } from "react";
import type { CashFlowAnalysis } from "@/types/contract";
import { Card } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";

interface CashFlowChartProps {
  analysis: CashFlowAnalysis;
  /** Today marker; defaults to new Date(). */
  today?: Date;
}

interface PlotPoint {
  index: number;
  date: Date;
  label: string;
  work: number;
  paid: number;
  /** Plot-space x position in user units (0–W). */
  x: number;
  /** Already-resolved y for work. */
  workY: number;
  /** Already-resolved y for paid. */
  paidY: number;
}

const W = 600;
const H = 200;
const padL = 50;
const padR = 30;
const padT = 18;
const padB = 36;
const plotW = W - padL - padR;
const plotH = H - padT - padB;

/**
 * Hand-rolled SVG chart: work delivered vs cash received, with the gap
 * shaded as exposure. Now interactive — hover anywhere in the plot to
 * snap a vertical crosshair to the nearest event and see a floating
 * tooltip with the values.
 */
export function CashFlowChart({ analysis, today = new Date() }: CashFlowChartProps) {
  const events = analysis.payment_events;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  // Resolve each event to a {date, work, paid} point — drop unparseable timing
  const points = useMemo(() => {
    if (events.length === 0) return [] as PlotPoint[];
    const parsed = events
      .map((e, i) => ({
        index: i,
        date: parseDate(e.timing),
        label: e.event,
        work: e.cumulative_work_value,
        paid: e.cumulative_paid,
      }))
      .filter((p): p is { index: number; date: Date; label: string; work: number; paid: number } =>
        p.date != null,
      );
    return parsed;
  }, [events]);

  const resolved = useMemo(() => {
    if (points.length < 2) return null;
    const maxWork = Math.max(...points.map((p) => p.work));
    const start = points[0]!.date;
    const lastPoint = points[points.length - 1]!.date;
    const end = today > lastPoint ? today : lastPoint;
    const totalDays = Math.max(1, daysBetween(start, end));
    const x = (d: Date) => padL + (daysBetween(start, d) / totalDays) * plotW;
    const y = (v: number) => padT + plotH - (v / maxWork) * plotH;
    const plotPoints: PlotPoint[] = points.map((p) => ({
      ...p,
      x: x(p.date),
      workY: y(p.work),
      paidY: y(p.paid),
    }));
    return { maxWork, start, end, totalDays, x, y, plotPoints };
  }, [points, today]);

  if (!resolved) return null;

  const { maxWork, start, end, x, plotPoints } = resolved;
  const todayX = today >= start && today <= end ? x(today) : null;
  const peak = points.reduce((a, b) => (b.work - b.paid > a.work - a.paid ? b : a));

  const workPath = plotPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.workY}`).join(" ");
  const paidPath = plotPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.paidY}`).join(" ");
  const exposurePath =
    plotPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.workY}`).join(" ") +
    " " +
    plotPoints.slice().reverse().map((p) => `L ${p.x} ${p.paidY}`).join(" ") +
    " Z";

  const yTicks = [0, maxWork / 2, maxWork];

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const userX = ((e.clientX - rect.left) / rect.width) * W;
    if (userX < padL || userX > W - padR) {
      setHoverIndex(null);
      return;
    }
    // Find nearest plotPoint by x distance
    let nearest = 0;
    let best = Infinity;
    for (let i = 0; i < plotPoints.length; i++) {
      const d = Math.abs(plotPoints[i]!.x - userX);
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

  const hover = hoverIndex !== null ? plotPoints[hoverIndex] : null;

  return (
    <Card className="bg-white p-5 ring-s200 shadow-soft">
      <header className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            Cash flow
          </div>
          <h4 className="font-display text-xl font-bold text-ink">Cash-flow exposure</h4>
        </div>
        {hover && (
          <div className="rounded-md bg-ink px-2 py-1 font-mono text-[10px] text-white">
            {fmtAxisLabel(hover.date)}
          </div>
        )}
      </header>
      <p className="-mt-1 mb-3 text-[12px] text-ink-soft">
        Work delivered vs. cash received. The hatched area is your current
        financial risk. Hover the chart for per-event detail.
      </p>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full cursor-crosshair touch-none"
          role="img"
          aria-label="Cash-flow exposure chart"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <defs>
            <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-caution-400)" strokeWidth="1" opacity="0.55" />
            </pattern>
          </defs>

          {yTicks.map((v) => (
            <g key={v}>
              <line
                x1={padL} x2={W - padR}
                y1={resolved.y(v)} y2={resolved.y(v)}
                stroke="var(--color-s200)" strokeWidth="1" strokeDasharray="2 3"
              />
              <text x={padL - 6} y={resolved.y(v) + 3} textAnchor="end" className="fill-ink-faint text-[9px] font-mono">
                {compactMoney(v, analysis.currency)}
              </text>
            </g>
          ))}

          <path d={exposurePath} fill="url(#hatch)" />

          <path d={workPath} fill="none" stroke="var(--color-brand-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d={paidPath} fill="none" stroke="var(--color-ink-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 3" />

          {plotPoints.map((p) => (
            <g key={p.index}>
              <circle cx={p.x} cy={p.workY} r="3" fill="var(--color-brand-500)" />
              <circle cx={p.x} cy={p.paidY} r="3" fill="var(--color-ink-faint)" />
            </g>
          ))}

          {/* Max-risk marker */}
          <g>
            <circle cx={resolved.x(peak.date)} cy={resolved.y(peak.work)} r="5" fill="var(--color-danger-500)" />
            <text x={resolved.x(peak.date)} y={resolved.y(peak.work) - 8} textAnchor="middle" className="fill-danger-500 text-[9px] font-bold">
              Max risk
            </text>
          </g>

          {/* Today line */}
          {todayX != null && (
            <g>
              <line x1={todayX} x2={todayX} y1={padT} y2={H - padB} stroke="var(--color-danger-500)" strokeWidth="1" strokeDasharray="2 2" />
              <text x={todayX} y={H - padB + 18} textAnchor="middle" className="fill-danger-500 text-[9.5px] font-bold">
                {fmtAxisLabel(today)}
              </text>
            </g>
          )}

          {/* Hover crosshair + emphasized circles */}
          {hover && (
            <g pointerEvents="none">
              <line
                x1={hover.x} x2={hover.x} y1={padT} y2={H - padB}
                stroke="var(--color-ink)" strokeWidth="1" strokeDasharray="3 3" opacity="0.4"
              />
              <circle cx={hover.x} cy={hover.workY} r="6" fill="none" stroke="var(--color-brand-500)" strokeWidth="2" />
              <circle cx={hover.x} cy={hover.paidY} r="6" fill="none" stroke="var(--color-ink-faint)" strokeWidth="2" />
            </g>
          )}

          {/* X-axis labels at each event (default render) */}
          {plotPoints.map((p) => (
            <text key={`x-${p.index}`} x={p.x} y={H - padB + 14} textAnchor="middle" className="fill-ink-faint text-[9px]">
              {fmtAxisLabel(p.date)}
            </text>
          ))}
        </svg>

        {/* Floating tooltip */}
        {hover && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 rounded-lg border border-s200 bg-white p-2.5 shadow-card"
            style={{
              left: `${(hover.x / W) * 100}%`,
              top: `${(Math.min(hover.workY, hover.paidY) / H) * 100 - 18}%`,
              minWidth: "180px",
            }}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
              {fmtAxisLabel(hover.date)}
            </div>
            <div className="mt-1 truncate text-[11.5px] font-semibold text-ink">
              {hover.label}
            </div>
            <dl className="mt-1.5 space-y-0.5 text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-brand-500" /> Work delivered
                </dt>
                <dd className="font-mono font-semibold text-brand-700">
                  {formatMoney(hover.work, analysis.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-1.5 text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-ink-faint" /> Cash received
                </dt>
                <dd className="font-mono font-semibold text-ink-soft">
                  {formatMoney(hover.paid, analysis.currency)}
                </dd>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-s100 pt-1">
                <dt className="text-caution-700">Exposure</dt>
                <dd className="font-mono font-semibold text-caution-700">
                  {formatMoney(hover.work - hover.paid, analysis.currency)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <Legend swatch="bg-brand-500" label="Work value" />
        <Legend swatch="bg-ink-faint" label="Cash received" dashed />
        <Legend swatch="bg-caution-400/55" label="Exposure gap" hatched />
      </div>
    </Card>
  );
}

function Legend({
  swatch,
  label,
  dashed,
  hatched,
}: {
  swatch: string;
  label: string;
  dashed?: boolean;
  hatched?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`h-2 w-3.5 rounded-sm ${swatch} ${
          dashed ? "border-y border-y-ink-faint border-dashed bg-transparent" : ""
        } ${hatched ? "bg-caution-400/45" : ""}`}
      />
      {label}
    </span>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

function parseDate(s: string): Date | null {
  const m = s.match(/^\d{4}-\d{2}-\d{2}/);
  if (!m) return null;
  const d = new Date(m[0]);
  return Number.isNaN(d.getTime()) ? null : d;
}
function daysBetween(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / 86_400_000);
}
function fmtAxisLabel(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function compactMoney(v: number, currency: string): string {
  const sym = currency === "NGN" ? "₦" : currency === "USD" ? "$" : currency === "GBP" ? "£" : "";
  if (v >= 1_000_000) return `${sym}${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${sym}${Math.round(v / 1000)}k`;
  return formatMoney(v, currency);
}
