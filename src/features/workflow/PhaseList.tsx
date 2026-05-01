import { useEffect, useState } from "react";
import type {
  Contract,
  PhaseIntelligenceEntry,
  WorkflowPhase,
} from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ChevronRight, Check } from "lucide-react";
import {
  completedTaskCount,
  isPhaseComplete,
  subscribe as subscribeCompletion,
} from "@/lib/api/completion";
import {
  PhaseDetailSheet,
  derivePhaseStatus,
  leverageVariant,
  synthesisePhaseFromIntel,
} from "@/features/workflow/PhaseDetailSheet";

interface PhaseListProps {
  /** The full contract — passed through so the drilldown sheet can drive
   * activity-log entries and per-phase pushes. */
  contract: Contract;
  phases: WorkflowPhase[];
  intelligence: PhaseIntelligenceEntry[];
  today?: Date;
}

export function PhaseList({
  contract,
  phases,
  intelligence,
  today = new Date(),
}: PhaseListProps) {
  if (phases.length === 0 && intelligence.length === 0) return null;

  const rows = phases.length > 0
    ? phases.map((p, i) => ({ phase: p, intel: intelligence[i] ?? null }))
    : intelligence.map((intel) => ({
        phase: synthesisePhaseFromIntel(intel),
        intel,
      }));

  const totalTasks = rows.reduce((acc, r) => acc + (r.phase?.tasks.length ?? 0), 0);

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Phases
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          {rows.length} phase{rows.length === 1 ? "" : "s"}
          {totalTasks > 0 && ` · ${totalTasks} task${totalTasks === 1 ? "" : "s"}`}
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          Each phase has a task list and an intelligence read. Tap a row to
          tick tasks off and mark phases complete.
        </p>
      </header>
      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {rows.map((r, i) => (
            <PhaseRow
              key={i}
              contract={contract}
              phaseIndex={i}
              phase={r.phase}
              intel={r.intel}
              today={today}
              isLast={i === rows.length - 1}
            />
          ))}
        </ol>
      </Card>
    </section>
  );
}

function PhaseRow({
  contract,
  phaseIndex,
  phase,
  intel,
  today,
  isLast,
}: {
  contract: Contract;
  phaseIndex: number;
  phase: WorkflowPhase;
  intel: PhaseIntelligenceEntry | null;
  today: Date;
  isLast: boolean;
}) {
  // Subscribe to completion changes so the row re-renders when checkboxes flip
  const [completionTick, setCompletionTick] = useState(0);
  useEffect(() => subscribeCompletion(() => setCompletionTick((t) => t + 1)), []);
  void completionTick;

  const completed = completedTaskCount(contract.contract_id, phaseIndex);
  const totalTasks = phase.tasks.length;
  const phaseExplicitlyDone = isPhaseComplete(contract.contract_id, phaseIndex);
  const allTasksDone = totalTasks > 0 && completed === totalTasks;
  const status = derivePhaseStatus(phase, today, phaseExplicitlyDone, allTasksDone);

  const statusVariant =
    status === "done" ? "success" : status === "active" ? "caution" : "neutral";
  const statusLabel =
    status === "done" ? "Done" : status === "active" ? "Active" : "Upcoming";
  const leverage = intel ? leverageVariant(intel.leverage_position) : null;
  const [open, setOpen] = useState(false);

  return (
    <>
      <li className="cursor-pointer">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-s100/60 ${
            isLast ? "" : "border-b border-s100"
          }`}
        >
          <span
            className={`flex h-6 w-6 flex-none items-center justify-center rounded-full font-mono text-[11px] font-bold ${
              status === "done"
                ? "bg-success-50 text-success-500"
                : "bg-brand-50 text-brand-700"
            }`}
          >
            {status === "done" ? <Check className="h-3 w-3" strokeWidth={3} /> : phaseIndex + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-ink">{phase.name}</div>
            <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
              {phase.start_date && formatDate(phase.start_date)}
              {phase.end_date && ` → ${formatDate(phase.end_date)}`}
              {phase.duration && ` · ${phase.duration}`}
              {totalTasks > 0 && ` · ${completed}/${totalTasks} tasks`}
              {intel && ` · ${intel.key_risks.length} risk${intel.key_risks.length === 1 ? "" : "s"}`}
            </div>
          </div>
          {leverage && (
            <Badge variant={leverage.variant} size="sm">{leverage.label}</Badge>
          )}
          <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
          <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
        </button>
      </li>
      <PhaseDetailSheet
        open={open}
        onOpenChange={setOpen}
        contract={contract}
        phaseIndex={phaseIndex}
        phase={phase}
        intel={intel}
        today={today}
        source="phase-list"
      />
    </>
  );
}
