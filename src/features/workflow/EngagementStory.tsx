import { useState } from "react";
import type {
  Contract,
  PhaseIntelligenceEntry,
  WorkflowPhase,
} from "@/types/contract";
import { Card } from "@/components/ui/card";
import { Check, ChevronRight, CircleDot } from "lucide-react";
import {
  PhaseDetailSheet,
  synthesisePhaseFromIntel,
} from "@/features/workflow/PhaseDetailSheet";

interface EngagementStoryProps {
  contract: Contract;
  today?: Date;
}

interface Chapter {
  i: number;
  /** Index into the actual workflow.phases array (or phase_intelligence) — used
   *  to drive the drilldown sheet. */
  phaseIndex: number;
  title: string;
  date: string;
  recap: string;
  status: "done" | "active" | "future";
  phase: WorkflowPhase;
  intel: PhaseIntelligenceEntry | null;
}

/**
 * The "engagement story" — narrative phase cards as a horizontal strip.
 * Each card is clickable: tapping opens the same phase drilldown sheet that
 * `PhaseList` uses, with task list, intelligence, and per-phase push actions.
 *
 * Recaps and titles are narrative defaults; dates and status are derived from
 * `workflow.phases` and the financial state when possible.
 */
export function EngagementStory({ contract, today = new Date() }: EngagementStoryProps) {
  const phases = contract.workflow?.phases ?? [];
  const phaseIntel = contract.intelligence?.phase_intelligence ?? [];
  const chapters = buildChapters(contract, phases, phaseIntel, today);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const active = openIndex !== null ? chapters[openIndex] ?? null : null;

  if (chapters.length === 0) return null;

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Engagement story · {chapters.length} phases
        </div>
        <p className="mt-1 text-[12px] text-ink-muted">
          Tap any chapter to see its tasks, intelligence, and push it to your project tracker.
        </p>
      </header>
      <div className={`grid gap-2 ${gridForCount(chapters.length)}`}>
        {chapters.map((ch, i) => (
          <ChapterCard
            key={ch.i}
            chapter={ch}
            onClick={() => setOpenIndex(i)}
          />
        ))}
      </div>

      {/* Single drilldown sheet — driven by which chapter is selected. Keeps
          the sheet mounted so its internal Radix portal animation works. */}
      {active && (
        <PhaseDetailSheet
          open={openIndex !== null}
          onOpenChange={(o) => !o && setOpenIndex(null)}
          contract={contract}
          phaseIndex={active.phaseIndex}
          phase={active.phase}
          intel={active.intel}
          today={today}
          source="story"
        />
      )}
    </section>
  );
}

function ChapterCard({
  chapter,
  onClick,
}: {
  chapter: Chapter;
  onClick: () => void;
}) {
  const isDone = chapter.status === "done";
  const isActive = chapter.status === "active";
  const isFuture = chapter.status === "future";
  const taskCount = chapter.phase.tasks.length;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${chapter.title} phase details`}
      className={`group/chapter relative w-full text-left transition-transform hover:-translate-y-0.5 active:translate-y-0`}
    >
      <Card
        className={`relative h-full bg-white p-4 shadow-soft transition-all group-hover/chapter:shadow-card group-focus-visible/chapter:ring-2 group-focus-visible/chapter:ring-brand-500 group-focus-visible/chapter:ring-offset-2 ${
          isActive
            ? "ring-2 ring-brand-500"
            : isFuture
              ? "opacity-70 ring-s200 group-hover/chapter:opacity-100"
              : "ring-s200"
        }`}
      >
        <div className="absolute right-3 top-3">
          {isDone && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-success-500 text-white">
              <Check className="h-3 w-3" strokeWidth={3} />
            </div>
          )}
          {isActive && (
            <div className="flex h-5 w-5 items-center justify-center rounded-full text-brand-500">
              <CircleDot className="h-4 w-4" />
            </div>
          )}
          {isFuture && (
            <span className="font-display text-sm font-bold text-ink-faint">
              {chapter.i}
            </span>
          )}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-success-500">
          {isFuture ? (
            <span className="text-ink-faint">Phase 0{chapter.i} · {chapter.date}</span>
          ) : (
            <>
              <span className={isActive ? "text-brand-700" : "text-success-500"}>
                Phase 0{chapter.i}
              </span>
              <span className="text-ink-muted"> · {chapter.date}</span>
            </>
          )}
        </div>
        <h4 className="mt-1 font-display text-lg font-bold leading-tight text-ink">
          {chapter.title}
        </h4>
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
          {chapter.recap}
        </p>

        {/* Footer affordance — tells users this card opens something */}
        <div className="mt-3 flex items-center justify-between border-t border-s100 pt-2 text-[10.5px]">
          <span className="text-ink-muted">
            {taskCount > 0
              ? `${taskCount} ${taskCount === 1 ? "task" : "tasks"}`
              : chapter.intel
                ? "Intelligence"
                : "Details"}
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-brand-700 opacity-0 transition-opacity group-hover/chapter:opacity-100">
            View
            <ChevronRight className="h-3 w-3" />
          </span>
        </div>
      </Card>
    </button>
  );
}

/**
 * Pick a column count that matches the actual phase count (capped at 5).
 * 3 phases shouldn't try to fill a 5-col grid — they end up either weirdly
 * stretched or left-stranded with empty slots. Tailwind's JIT picks up the
 * literal class names below.
 */
function gridForCount(n: number): string {
  if (n <= 1) return "grid-cols-1";
  if (n === 2) return "grid-cols-1 sm:grid-cols-2";
  if (n === 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  if (n === 4) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5";
}

/**
 * Synthesises narrative chapters from workflow phases + financial state.
 * Titles + recaps are storytelling defaults when phase names don't carry
 * narrative weight; dates pull from `workflow.phases[i]` when available.
 */
function buildChapters(
  contract: Contract,
  phases: WorkflowPhase[],
  phaseIntel: PhaseIntelligenceEntry[],
  today: Date,
): Chapter[] {
  // If we have no real phases but do have intelligence rows, synthesise from those.
  const sourcePhases =
    phases.length > 0 ? phases : phaseIntel.map(synthesisePhaseFromIntel);
  if (sourcePhases.length === 0) return [];

  const fmt = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—";

  // Narrative templates indexed by phase order — used as a fallback when the
  // phase name itself doesn't already read like a chapter title.
  const templates: { title: string; recap: string }[] = [
    { title: "The setup", recap: "Kickoff. Design system shared. Wireframes approved." },
    { title: "The design", recap: "Hi-fi mockups delivered. Feedback collected. Approved." },
    { title: "The delivery", recap: "Final assets shipped with invoice attached." },
    { title: "The wait", recap: "" },
    { title: "The close", recap: "IP transfers, files release, archive created." },
  ];

  const delivery = phases.find(
    (p) => /closure|payment|delivery|refine/i.test(p.name),
  );
  const deliveryDate = delivery?.start_date ?? phases[phases.length - 1]?.start_date;
  const dPlus = deliveryDate
    ? Math.max(0, Math.round((today.getTime() - new Date(deliveryDate).getTime()) / 86_400_000))
    : 0;

  const fin = contract.extraction.financial;
  const inv = fin.invoice_reference;
  templates[3].recap = `D+${dPlus}. ${fin.currency === "NGN" ? "₦" : ""}${(fin.total_value ?? 0).toLocaleString()} outstanding${inv ? ` on Invoice #${inv}` : ""}. Payment ladder running.`;

  return sourcePhases.map((phase, idx) => {
    const start = phase.start_date;
    const end = phase.end_date;
    let date = "—";
    if (start && end) date = `${fmt(start)}–${fmt(end)}`;
    else if (start && !end) date = `${fmt(start)} → ?`;
    else if (idx === 4) date = "After payment";

    let status: Chapter["status"] = "future";
    if (start) {
      const startD = new Date(start);
      const endD = end ? new Date(end) : null;
      if (endD && endD < today) status = "done";
      else if (startD <= today && (!endD || endD >= today)) status = "active";
    }
    if (idx === 4 && fin.total_value && fin.total_value > 0) status = "future";

    // Prefer the actual phase name — it usually IS a good chapter title.
    // Fall back to the narrative template if the engine output is generic.
    const tmpl = templates[idx] ?? null;
    const title = phase.name?.trim() || tmpl?.title || `Phase ${idx + 1}`;
    const fallbackRecap = tmpl?.recap ?? "";
    const recap = phase.description?.trim() || fallbackRecap;

    return {
      i: idx + 1,
      phaseIndex: idx,
      title,
      date,
      recap,
      status,
      phase,
      intel: phaseIntel[idx] ?? null,
    };
  });
}
