import type { WorkflowPhase, WorkflowTask } from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ChevronRight } from "lucide-react";

interface WorkflowPhasesProps {
  phases: WorkflowPhase[];
  today?: Date;
}

export function WorkflowPhases({ phases, today = new Date() }: WorkflowPhasesProps) {
  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Workflow
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          {phases.length} phases · {phases.reduce((acc, p) => acc + p.tasks.length, 0)} tasks
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          The engine broke the engagement into phases with extracted, inferred,
          or suggested tasks. Tap a phase to see its task list and basis sources.
        </p>
      </header>
      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {phases.map((phase, i) => (
            <PhaseRow
              key={i}
              phase={phase}
              index={i + 1}
              today={today}
              isLast={i === phases.length - 1}
            />
          ))}
        </ol>
      </Card>
    </section>
  );
}

function PhaseRow({
  phase,
  index,
  today,
  isLast,
}: {
  phase: WorkflowPhase;
  index: number;
  today: Date;
  isLast: boolean;
}) {
  const status = phaseStatus(phase, today);
  const statusVariant =
    status === "done" ? "success" : status === "active" ? "caution" : "neutral";
  const statusLabel =
    status === "done" ? "Done" : status === "active" ? "Active" : "Upcoming";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className="cursor-pointer">
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-50 font-mono text-[11px] font-bold text-brand-700">
              {index}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">{phase.name}</div>
              <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                {formatDate(phase.start_date)}
                {phase.end_date && ` → ${formatDate(phase.end_date)}`} · {phase.duration} ·{" "}
                {phase.tasks.length} task{phase.tasks.length === 1 ? "" : "s"}
              </div>
            </div>
            <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="brand" size="sm">Phase {index}</Badge>
            <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {phase.name}
          </SheetTitle>
          <SheetDescription className="text-left">
            {formatDate(phase.start_date)}
            {phase.end_date && ` → ${formatDate(phase.end_date)}`} · {phase.duration}
          </SheetDescription>
        </SheetHeader>

        {phase.description && (
          <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">
            {phase.description}
          </p>
        )}

        <div className="mt-5">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
            Tasks ({phase.tasks.length})
          </div>
          <ol className="space-y-1.5">
            {phase.tasks.map((t, i) => (
              <TaskItem key={i} task={t} />
            ))}
          </ol>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TaskItem({ task }: { task: WorkflowTask }) {
  const basisVariant =
    task.basis === "extracted"
      ? "brand"
      : task.basis === "inferred"
        ? "caution"
        : "neutral";
  const isClient = /^client/i.test(task.assignee);
  return (
    <li className="flex items-start gap-2 rounded-md border border-s100 bg-s100/40 px-3 py-2 text-[12.5px]">
      <span
        className={`mt-1 h-1.5 w-1.5 flex-none rounded-full ${
          isClient ? "bg-caution-500" : "bg-brand-500"
        }`}
      />
      <div className="min-w-0 flex-1">
        <div className="text-ink">{task.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px]">
          <Badge variant={basisVariant} size="sm" title={task.basis_source ?? task.basis}>
            {task.basis}
          </Badge>
          <span className="text-ink-muted">
            {task.assignee} · {task.duration}
          </span>
          {task.deliverable_id && (
            <span className="font-mono text-ink-faint">→ {task.deliverable_id}</span>
          )}
        </div>
      </div>
    </li>
  );
}

function phaseStatus(phase: WorkflowPhase, today: Date): "done" | "active" | "upcoming" {
  const start = new Date(phase.start_date);
  const end = phase.end_date ? new Date(phase.end_date) : null;
  if (end && end < today) return "done";
  if (start <= today && (!end || end >= today)) return "active";
  return "upcoming";
}
