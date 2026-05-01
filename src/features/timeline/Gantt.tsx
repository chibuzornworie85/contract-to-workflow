import { useState } from "react";
import type {
  Deliverable,
  Timeline,
  WorkflowPhase,
} from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";

interface GanttProps {
  timeline: Timeline;
  deliverables: Deliverable[];
  /** Optional richer phase set from `workflow.phases`. If provided, used as the primary bar set. */
  workflowPhases?: WorkflowPhase[];
  /** Deliverable IDs on the critical path; matching phase bars get a danger-tinted ring. */
  criticalPath?: string[];
  today?: Date;
}

interface Phaselike {
  name: string;
  start: Date;
  end: Date;
  duration: string;
}

interface Pin {
  date: Date;
  label: string;
  variant: "start" | "delivery" | "deliverable";
}

export function Gantt({
  timeline,
  deliverables,
  workflowPhases,
  criticalPath = [],
  today = new Date(),
}: GanttProps) {
  const criticalSet = new Set(criticalPath);
  // Hover + click drill-down state
  const [hoveredPhaseIndex, setHoveredPhaseIndex] = useState<number | null>(null);
  const [drawerPhase, setDrawerPhase] = useState<{
    index: number;
    phase: Phaselike;
    workflow?: WorkflowPhase;
  } | null>(null);
  const sourcePhases =
    workflowPhases && workflowPhases.length > 0 ? workflowPhases : timeline.phases;

  const phases: Phaselike[] = sourcePhases
    .map((p) => {
      const start = parseDate(p.start_date);
      const end = parseDate(p.end_date);
      if (!start) return null;
      return {
        name: p.name,
        start,
        end: end ?? addDays(start, 7),
        duration: p.duration ?? "—",
      };
    })
    .filter((p): p is Phaselike => p !== null);

  const milestonePins: Pin[] = timeline.milestones
    .map((m) => {
      const date = parseDate(m.date);
      if (!date) return null;
      return {
        date,
        label: m.name,
        variant: (m.type === "delivery" ? "delivery" : "start") as Pin["variant"],
      };
    })
    .filter((p): p is Pin => p !== null);

  const deliverablePins: Pin[] = deliverables
    .map((d): Pin | null => {
      const date = parseDate(d.due_date);
      if (!date) return null;
      return { date, label: d.name, variant: "deliverable" };
    })
    .filter((p): p is Pin => p !== null);

  // Window: pad both edges so pins at the project's first/last date don't
  // get clipped by their `translate-x-1/2` (otherwise the centered label
  // overflows the plot area's left rail / right border).
  const PAD_DAYS = 4;
  const projectStart = phases[0]?.start ?? parseDate(timeline.start_date);
  const projectEnd = phases.length > 0
    ? phases.reduce((m, p) => (p.end > m ? p.end : m), phases[0]!.end)
    : parseDate(timeline.end_date);
  if (!projectStart || !projectEnd) {
    return <EmptyState reason="No usable timeline data" />;
  }
  const lastEnd = projectEnd;
  const earliest = addDays(projectStart, -PAD_DAYS);
  const windowEnd = maxDate(addDays(lastEnd, PAD_DAYS), addDays(today, PAD_DAYS));
  const span = Math.max(1, signedDaysBetween(earliest, windowEnd));
  const todayPct = signedPercent(earliest, today, span);
  const todayInWindow = todayPct >= 0 && todayPct <= 100;
  const projectEndPct = clampPct(signedPercent(earliest, lastEnd, span));

  // Stagger pins that share the same x position so labels don't overlap.
  const allPins = [...milestonePins, ...deliverablePins];
  const pinLanes = layoutPinLanes(allPins, earliest, span);

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Chart
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Project timeline
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          {phases.length} phase{phases.length === 1 ? "" : "s"} · {milestonePins.length} milestone
          {milestonePins.length === 1 ? "" : "s"} · {deliverablePins.length} deliverable
          {deliverablePins.length === 1 ? "" : "s"} ·{" "}
          {formatDate(toIsoDate(earliest))} → {formatDate(toIsoDate(windowEnd))}
        </p>
      </header>

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <div className="overflow-x-auto">
        <div className="flex min-w-[640px]">
          {/* Left rail: phase labels */}
          <div className="w-44 flex-none border-r border-s100 bg-s100/30">
            <div className="h-7 border-b border-s100" />
            {phases.map((p, i) => {
              const status = phaseStatus(p, today);
              return (
                <div
                  key={i}
                  className="flex h-12 items-center gap-2 border-b border-s100 px-3 last:border-b-0"
                >
                  <span
                    className={`h-2 w-2 flex-none rounded-full ${
                      status === "done"
                        ? "bg-success-500"
                        : status === "active"
                          ? "bg-caution-500"
                          : "bg-ink-faint"
                    }`}
                  />
                  <span className="truncate text-[12px] font-semibold text-ink" title={p.name}>
                    {p.name}
                  </span>
                </div>
              );
            })}
            {/* Pin lane gutter label */}
            <div className="h-16 border-t border-s100 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Markers
            </div>
          </div>

          {/* Right plot area */}
          <div className="relative flex-1 overflow-hidden">
            {/* Week strip */}
            <WeekStrip start={earliest} end={windowEnd} span={span} />

            {/* Post-end zone — amber-tinted with an inline label so users
                read it as "awaiting payment" rather than "project drift". */}
            {projectEndPct < 100 && (
              <div
                className="absolute inset-y-0 flex items-end bg-caution-50/70 ring-1 ring-inset ring-caution-100"
                style={{ left: `${projectEndPct}%`, right: 0 }}
              >
                <div className="absolute left-2 top-2 rounded bg-caution-500 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white shadow-sm">
                  Awaiting payment
                </div>
              </div>
            )}

            {/* Phase rows — interactive */}
            <div>
              {phases.map((p, i) => {
                const left = clampPct(signedPercent(earliest, p.start, span));
                const right = clampPct(signedPercent(earliest, p.end, span));
                const width = Math.max(1, right - left);
                const status = phaseStatus(p, today);
                const isHovered = hoveredPhaseIndex === i;
                // A phase is "on the critical path" if any of its tasks reference a critical-path deliverable.
                const wfPhase = workflowPhases?.[i];
                const onCriticalPath = wfPhase?.tasks?.some(
                  (t) => t.deliverable_id && criticalSet.has(t.deliverable_id),
                );
                return (
                  <div
                    key={i}
                    className={`relative h-12 border-b border-s100 last:border-b-0 transition-colors ${
                      isHovered ? "bg-brand-50/40" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredPhaseIndex(i)}
                      onMouseLeave={() => setHoveredPhaseIndex(null)}
                      onClick={() =>
                        setDrawerPhase({
                          index: i,
                          phase: p,
                          workflow: workflowPhases?.[i],
                        })
                      }
                      aria-label={`${p.name} · ${formatDate(toIsoDate(p.start))} → ${formatDate(toIsoDate(p.end))} · click for details`}
                      className={`absolute inset-y-2 flex cursor-pointer items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold shadow-sm transition-all hover:brightness-95 hover:shadow-md ${
                        status === "done"
                          ? "bg-success-500 text-white"
                          : status === "active"
                            ? "bg-caution-500 text-white"
                            : "bg-brand-500/30 text-brand-700 ring-1 ring-inset ring-brand-500/40"
                      } ${isHovered ? "ring-2 ring-brand-500 ring-offset-1" : ""} ${
                        onCriticalPath && !isHovered ? "ring-2 ring-danger-400 ring-offset-1" : ""
                      }`}
                      style={{ left: `${left}%`, width: `${width}%` }}
                    >
                      {onCriticalPath && (
                        <span
                          className="h-1.5 w-1.5 flex-none rounded-full bg-danger-500"
                          title="On the critical path"
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{shortenName(p.name)}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Hover tooltip — positioned above the hovered phase */}
            {hoveredPhaseIndex !== null && phases[hoveredPhaseIndex] && (() => {
              const p = phases[hoveredPhaseIndex]!;
              const left = clampPct(signedPercent(earliest, p.start, span));
              const right = clampPct(signedPercent(earliest, p.end, span));
              const width = Math.max(1, right - left);
              const center = left + width / 2;
              const status = phaseStatus(p, today);
              const wf = workflowPhases?.[hoveredPhaseIndex];
              return (
                <div
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-lg border border-s200 bg-white p-2.5 shadow-card"
                  style={{
                    left: `${center}%`,
                    top: `${28 + hoveredPhaseIndex * 48 + 6}px`,
                    minWidth: "220px",
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant={status === "done" ? "success" : status === "active" ? "caution" : "neutral"}
                      size="sm"
                    >
                      {status === "done" ? "Done" : status === "active" ? "Active" : "Upcoming"}
                    </Badge>
                    <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                      Phase {hoveredPhaseIndex + 1}
                    </span>
                  </div>
                  <div className="mt-1 text-[12px] font-semibold leading-snug text-ink">
                    {p.name}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-ink-muted">
                    {formatDate(toIsoDate(p.start))} → {formatDate(toIsoDate(p.end))} · {p.duration}
                  </div>
                  {wf?.tasks?.length ? (
                    <div className="mt-1 text-[10.5px] text-ink-muted">
                      {wf.tasks.length} task{wf.tasks.length === 1 ? "" : "s"} · click for details
                    </div>
                  ) : (
                    <div className="mt-1 text-[10.5px] text-ink-faint">click for details</div>
                  )}
                </div>
              );
            })()}

            {/* Pin lane */}
            <div className="relative h-16 border-t border-s100">
              {pinLanes.map((pin, i) => (
                <PinMarker key={i} pin={pin} earliest={earliest} span={span} />
              ))}
            </div>

            {/* Today vertical line — overlays everything */}
            {todayInWindow && (
              <div
                className="pointer-events-none absolute inset-y-0 z-10"
                style={{ left: `${todayPct}%` }}
              >
                <div className="absolute inset-y-0 w-px bg-danger-500" />
                <div className="absolute -translate-x-1/2 rounded-b bg-danger-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-sm">
                  Today
                </div>
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-s100 bg-s100/30 px-4 py-2 text-[10.5px] text-ink-muted">
          <Legend swatch="bg-success-500" label="Phase complete" />
          <Legend swatch="bg-caution-500" label="Active phase" />
          <Legend swatch="bg-brand-500/30 ring-1 ring-brand-500/40" label="Upcoming phase" />
          <Legend swatch="bg-ink rotate-45" label="Project start" diamond />
          <Legend swatch="bg-success-500 rotate-45" label="Delivery milestone" diamond />
          <Legend swatch="bg-brand-500 rotate-45" label="Deliverable" diamond />
          <Legend swatch="bg-danger-500" label="Today" />
          {criticalPath.length > 0 && (
            <Legend swatch="bg-danger-400 ring-2 ring-danger-400" label="Critical path" />
          )}
        </div>
      </Card>

      {/* Phase drill-down Sheet */}
      <Sheet
        open={drawerPhase !== null}
        onOpenChange={(o) => !o && setDrawerPhase(null)}
      >
        <SheetContent className="w-full sm:max-w-md p-6 overflow-y-auto">
          {drawerPhase && (
            <>
              <SheetHeader className="px-0 text-left">
                <div className="mb-2 flex items-center gap-2">
                  <Badge variant="brand" size="sm">Phase {drawerPhase.index + 1}</Badge>
                  <Badge
                    variant={
                      phaseStatus(drawerPhase.phase, today) === "done"
                        ? "success"
                        : phaseStatus(drawerPhase.phase, today) === "active"
                          ? "caution"
                          : "neutral"
                    }
                    size="sm"
                  >
                    {phaseStatus(drawerPhase.phase, today) === "done"
                      ? "Done"
                      : phaseStatus(drawerPhase.phase, today) === "active"
                        ? "Active"
                        : "Upcoming"}
                  </Badge>
                </div>
                <SheetTitle className="font-display text-xl text-left">
                  {drawerPhase.phase.name}
                </SheetTitle>
                <SheetDescription className="text-left">
                  {formatDate(toIsoDate(drawerPhase.phase.start))} →{" "}
                  {formatDate(toIsoDate(drawerPhase.phase.end))} · {drawerPhase.phase.duration}
                </SheetDescription>
              </SheetHeader>

              {drawerPhase.workflow?.description && (
                <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">
                  {drawerPhase.workflow.description}
                </p>
              )}

              {drawerPhase.workflow?.tasks && drawerPhase.workflow.tasks.length > 0 && (
                <div className="mt-4">
                  <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                    Tasks ({drawerPhase.workflow.tasks.length})
                  </div>
                  <ol className="space-y-1.5">
                    {drawerPhase.workflow.tasks.map((t, i) => {
                      const isClient = /^client/i.test(t.assignee);
                      return (
                        <li
                          key={i}
                          className="flex items-start gap-2 rounded-md border border-s100 bg-s100/40 px-3 py-2 text-[12.5px]"
                        >
                          <span
                            className={`mt-1 h-1.5 w-1.5 flex-none rounded-full ${
                              isClient ? "bg-caution-500" : "bg-brand-500"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-ink">{t.name}</div>
                            <div className="mt-0.5 text-[10.5px] text-ink-muted">
                              {t.assignee} · {t.duration} · {t.basis}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {!drawerPhase.workflow?.tasks?.length && (
                <p className="mt-4 text-[12px] text-ink-muted">
                  No task breakdown available for this phase. Workflow data may
                  be limited in the engine output.
                </p>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}

function PinMarker({
  pin,
  earliest,
  span,
}: {
  pin: PinWithLane;
  earliest: Date;
  span: number;
}) {
  const left = clampPct(signedPercent(earliest, pin.date, span));
  const color =
    pin.variant === "delivery"
      ? "bg-success-500"
      : pin.variant === "deliverable"
        ? "bg-brand-500"
        : "bg-ink";
  // Smart anchor: center labels in the middle of the chart, but at the very
  // edges anchor to the diamond's left/right so the 140px label can never
  // spill past the plot area. Hardcoded thresholds match a label half-width
  // of ~70px against a typical plot width of ~960px (≈7%).
  const anchor =
    left < 7
      ? "translate-x-0"
      : left > 93
        ? "-translate-x-full"
        : "-translate-x-1/2";
  // Keep the diamond visually centered on the date even when the label is
  // anchored off-center — apply a compensating offset only to the diamond.
  const diamondAlign =
    left < 7 ? "ml-0" : left > 93 ? "ml-auto" : "mx-auto";
  return (
    <div
      className={`absolute text-center ${anchor}`}
      style={{ left: `${left}%`, top: pin.lane === 0 ? 8 : 36 }}
    >
      <div className={`h-2.5 w-2.5 rotate-45 ${diamondAlign} ${color}`} />
      <div
        className={`mt-1 max-w-[140px] truncate text-[10px] leading-tight text-ink ${
          left < 7 ? "text-left" : left > 93 ? "text-right" : ""
        }`}
      >
        <span className="font-semibold" title={pin.label}>
          {pin.label}
        </span>
      </div>
      <div
        className={`text-[9.5px] text-ink-muted ${
          left < 7 ? "text-left" : left > 93 ? "text-right" : ""
        }`}
      >
        {formatDate(toIsoDate(pin.date))}
      </div>
    </div>
  );
}

function WeekStrip({
  start,
  end,
  span,
}: {
  start: Date;
  end: Date;
  span: number;
}) {
  const weeks: { label: string; left: number }[] = [];
  // First Monday at or after `start`
  let cursor = nextMondayOnOrAfter(start);
  while (cursor <= end) {
    const left = signedPercent(start, cursor, span);
    if (left >= 0 && left <= 100) {
      weeks.push({
        label: cursor.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        left,
      });
    }
    cursor = addDays(cursor, 7);
  }
  return (
    <div className="relative h-7 border-b border-s100 bg-s100/30">
      {weeks.map((w, i) => (
        <div
          key={i}
          className="absolute top-0 flex h-full items-center pl-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-ink-muted"
          style={{ left: `${w.left}%` }}
        >
          <span className="border-l border-s200 pl-1.5">{w.label}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({
  swatch,
  label,
  diamond,
}: {
  swatch: string;
  label: string;
  diamond?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block ${diamond ? "h-2 w-2" : "h-2 w-3.5 rounded-sm"} ${swatch}`} />
      {label}
    </span>
  );
}

function EmptyState({ reason }: { reason: string }) {
  return (
    <div className="rounded-xl border border-dashed border-s300 bg-white/60 p-8 text-center text-ink-muted">
      <div className="font-semibold text-ink">No timeline available</div>
      <p className="mt-1 text-[13px]">{reason}</p>
    </div>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

interface PinWithLane extends Pin {
  lane: number;
}

/** Greedy two-lane stagger: pins close in x land on alternating rows so labels don't collide. */
function layoutPinLanes(pins: Pin[], earliest: Date, span: number): PinWithLane[] {
  const sorted = [...pins].sort((a, b) => a.date.getTime() - b.date.getTime());
  const lastX: [number, number] = [-Infinity, -Infinity];
  return sorted.map((p) => {
    const x = signedPercent(earliest, p.date, span);
    const MIN_GAP = 8; // percent
    const lane = x - lastX[0]! < MIN_GAP && x - lastX[1]! >= MIN_GAP ? 1 : 0;
    lastX[lane] = x;
    return { ...p, lane };
  });
}

function shortenName(name: string): string {
  // "Initial SOW — Contract Details and Analysis Page Redesign" → "Contract Details and Analysis Page Redesign"
  if (name.includes("—")) {
    const tail = name.split("—").slice(-1)[0]?.trim();
    if (tail) return tail;
  }
  return name;
}

function phaseStatus(p: Phaselike, today: Date): "done" | "active" | "upcoming" {
  if (p.end < today) return "done";
  if (p.start <= today && p.end >= today) return "active";
  return "upcoming";
}

function parseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}
function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
/** Signed days from a → b. Positive when b is after a, negative when before. */
function signedDaysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}
function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}
function maxDate(a: Date, b: Date): Date {
  return a > b ? a : b;
}
function signedPercent(start: Date, target: Date, span: number): number {
  return (signedDaysBetween(start, target) / span) * 100;
}
function clampPct(n: number): number {
  return Math.max(0, Math.min(100, n));
}
function nextMondayOnOrAfter(d: Date): Date {
  const out = new Date(d);
  const day = out.getDay();
  const offset = day === 1 ? 0 : (8 - day) % 7;
  out.setDate(out.getDate() + offset);
  return out;
}
