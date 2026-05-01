import { useEffect, useState } from "react";
import type {
  Contract,
  PhaseIntelligenceEntry,
  WorkflowPhase,
  WorkflowTask,
} from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertTriangle,
  Check,
  ListChecks,
  Send,
} from "lucide-react";
import {
  isPhaseComplete,
  isTaskComplete,
  setPhaseComplete,
  setTaskComplete,
  subscribe as subscribeCompletion,
  completedTaskCount,
} from "@/lib/api/completion";
import { logActivity } from "@/lib/api/activity";
import { toastWithUndo } from "@/lib/toast-undo";
import {
  listConnections,
  INTEGRATIONS,
  type IntegrationDef,
} from "@/lib/api/integrations";
import { pushPhaseToTool } from "@/features/plan/push-tasks";

/* ── public types + helpers ────────────────────────────────────── */

export type PhaseStatus = "done" | "active" | "upcoming";
type DrawerView = "tasks" | "intel";

interface PhaseDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: Contract;
  phaseIndex: number;
  phase: WorkflowPhase;
  intel: PhaseIntelligenceEntry | null;
  today?: Date;
  /** Where this drilldown was opened from. Just for activity-log context. */
  source?: "phase-list" | "story" | "tasks-overview";
}

/**
 * Controlled drilldown sheet for a workflow phase. Used by:
 *   - `PhaseList` rows (Chart tab)
 *   - `EngagementStory` chapter cards (Chart tab top)
 *
 * Renders side-right on desktop, bottom-sheet on mobile (handled inside
 * `SheetContent`). Always shows the phase header with status; switches
 * between Tasks and Intelligence views when both exist.
 */
export function PhaseDetailSheet({
  open,
  onOpenChange,
  contract,
  phaseIndex,
  phase,
  intel,
  today = new Date(),
}: PhaseDetailSheetProps) {
  // Re-render when completion state changes elsewhere
  const [tick, setTick] = useState(0);
  useEffect(() => subscribeCompletion(() => setTick((t) => t + 1)), []);
  void tick;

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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="brand" size="sm">Phase {phaseIndex + 1}</Badge>
            <Badge variant={statusVariant} size="sm">{statusLabel}</Badge>
            {leverage && (
              <Badge variant={leverage.variant} size="sm">
                Leverage: {leverage.label}
              </Badge>
            )}
            {totalTasks > 0 && (
              <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
                {completed}/{totalTasks} tasks
              </span>
            )}
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {phase.name}
          </SheetTitle>
          <SheetDescription className="text-left">
            {phase.start_date && formatDate(phase.start_date)}
            {phase.end_date && ` → ${formatDate(phase.end_date)}`}
            {phase.duration && ` · ${phase.duration}`}
          </SheetDescription>
        </SheetHeader>

        <PhaseDetailBody
          contract={contract}
          phaseIndex={phaseIndex}
          phase={phase}
          intel={intel}
          phaseExplicitlyDone={phaseExplicitlyDone}
          allTasksDone={allTasksDone}
        />
      </SheetContent>
    </Sheet>
  );
}

/* ── inner body ────────────────────────────────────────────────── */

function PhaseDetailBody({
  contract,
  phaseIndex,
  phase,
  intel,
  phaseExplicitlyDone,
  allTasksDone,
}: {
  contract: Contract;
  phaseIndex: number;
  phase: WorkflowPhase;
  intel: PhaseIntelligenceEntry | null;
  phaseExplicitlyDone: boolean;
  allTasksDone: boolean;
}) {
  const hasTasks = phase.tasks.length > 0;
  const hasIntel = !!intel;
  const [view, setView] = useState<DrawerView>(hasTasks ? "tasks" : "intel");

  // Track connected project tools so we can offer per-phase push from inside
  // the drawer. This makes the EngagementStory drilldown feel productive,
  // not just informational.
  const [connections, setConnections] = useState(() => listConnections());
  useEffect(() => {
    const refresh = () => setConnections(listConnections());
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const projectTools: IntegrationDef[] = INTEGRATIONS.filter(
    (i) => i.category === "project" && connections.some((c) => c.id === i.id),
  );

  function togglePhaseDone() {
    const next = !phaseExplicitlyDone;
    setPhaseComplete(contract.contract_id, phaseIndex, next);
    logActivity({
      contractId: contract.contract_id,
      kind: "generic",
      message: next
        ? `Phase ${phaseIndex + 1} marked complete`
        : `Phase ${phaseIndex + 1} reopened`,
      detail: phase.name,
    });
    toastWithUndo({
      message: next ? `${phase.name} marked complete` : `${phase.name} reopened`,
      undo: () => {
        setPhaseComplete(contract.contract_id, phaseIndex, !next);
        logActivity({
          contractId: contract.contract_id,
          kind: "generic",
          message: `Undo: ${next ? "phase reopened" : "phase marked complete"}`,
        });
      },
    });
  }

  if (!hasTasks && !hasIntel) {
    return (
      <div className="mt-5 rounded-lg border border-dashed border-s300 p-6 text-center text-[13px] text-ink-muted">
        No tasks or intelligence available for this phase.
      </div>
    );
  }

  return (
    <>
      {hasTasks && hasIntel && (
        <div className="mt-5 inline-flex rounded-lg border border-s200 bg-s100/50 p-0.5">
          <SegmentButton active={view === "tasks"} onClick={() => setView("tasks")}>
            <ListChecks className="h-3 w-3" />
            Tasks ({phase.tasks.length})
          </SegmentButton>
          <SegmentButton active={view === "intel"} onClick={() => setView("intel")}>
            <AlertTriangle className="h-3 w-3" />
            Intelligence
          </SegmentButton>
        </div>
      )}

      {phase.description && (
        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
          {phase.description}
        </p>
      )}

      {view === "tasks" && hasTasks && (
        <TasksBlock
          contractId={contract.contract_id}
          phaseIndex={phaseIndex}
          tasks={phase.tasks}
        />
      )}
      {view === "intel" && hasIntel && intel && <IntelBlock intel={intel} />}

      {/* ── Phase-level actions ──────────────────────────────────── */}
      <div className="mt-6 space-y-3 border-t border-s100 pt-4">
        {/* Per-phase push to a connected PM tool — appears only when one or
            more project trackers are connected. */}
        {hasTasks && projectTools.length > 0 && (
          <div className="rounded-md border border-brand-100 bg-brand-50/40 p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
              Push this phase to
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {projectTools.map((t) => (
                <Button
                  key={t.id}
                  size="sm"
                  variant="outline"
                  onClick={() => pushPhaseToTool(contract, phase, t.id)}
                  className="gap-1.5 text-[11.5px]"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-4 w-4 flex-none items-center justify-center rounded text-[9px] font-bold text-white"
                    style={{ background: t.accent }}
                  >
                    {t.icon}
                  </span>
                  {t.name}
                  <Send className="h-3 w-3" />
                </Button>
              ))}
            </div>
            <p className="mt-1.5 text-[10.5px] text-ink-muted">
              Pushes {phase.tasks.length}{" "}
              {phase.tasks.length === 1 ? "task" : "tasks"} from this phase only.
            </p>
          </div>
        )}

        {hasTasks && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] text-ink-muted">
              {phaseExplicitlyDone
                ? "You marked this phase complete."
                : allTasksDone
                  ? "All tasks ticked. You can mark the phase complete."
                  : "Tick each task or mark the whole phase complete."}
            </span>
            <Button
              size="sm"
              variant={phaseExplicitlyDone ? "outline" : "default"}
              onClick={togglePhaseDone}
              className="gap-1 text-[11.5px]"
            >
              {phaseExplicitlyDone ? (
                <>Reopen phase</>
              ) : (
                <>
                  <Check className="h-3 w-3" /> Mark phase complete
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/* ── tasks ─────────────────────────────────────────────────────── */

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
        active
          ? "bg-white text-ink shadow-sm ring-1 ring-s200"
          : "text-ink-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function TasksBlock({
  contractId,
  phaseIndex,
  tasks,
}: {
  contractId: string;
  phaseIndex: number;
  tasks: WorkflowTask[];
}) {
  return (
    <div className="mt-4">
      <ol className="space-y-1.5">
        {tasks.map((t, i) => (
          <TaskItem
            key={i}
            contractId={contractId}
            phaseIndex={phaseIndex}
            taskIndex={i}
            task={t}
          />
        ))}
      </ol>
    </div>
  );
}

function TaskItem({
  contractId,
  phaseIndex,
  taskIndex,
  task,
}: {
  contractId: string;
  phaseIndex: number;
  taskIndex: number;
  task: WorkflowTask;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => subscribeCompletion(() => setTick((t) => t + 1)), []);
  void tick;

  const done = isTaskComplete(contractId, phaseIndex, taskIndex);

  function toggle() {
    setTaskComplete(contractId, phaseIndex, taskIndex, !done);
    logActivity({
      contractId,
      kind: "generic",
      message: done ? `Task reopened` : `Task completed`,
      detail: task.name,
    });
  }

  const basisVariant =
    task.basis === "extracted"
      ? "brand"
      : task.basis === "inferred"
        ? "caution"
        : "neutral";
  const isClient = /^client/i.test(task.assignee);
  return (
    <li
      className={`flex items-start gap-2 rounded-md border border-s100 px-3 py-2 text-[12.5px] ${
        done ? "bg-success-50/40" : "bg-s100/40"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={toggle}
        aria-label={done ? "Mark task incomplete" : "Mark task complete"}
        className={`mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded border transition-all ${
          done
            ? "border-success-500 bg-success-500 text-white scale-100"
            : "border-s300 bg-white hover:border-brand-500"
        }`}
      >
        {done && (
          <Check
            className="h-3 w-3 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in-0 motion-safe:duration-200"
            strokeWidth={3}
          />
        )}
      </button>
      <span
        className={`mt-1.5 h-1.5 w-1.5 flex-none rounded-full ${
          isClient ? "bg-caution-500" : "bg-brand-500"
        }`}
      />
      <div className="min-w-0 flex-1">
        <div className={done ? "text-ink-muted line-through" : "text-ink"}>
          {task.name}
        </div>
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

/* ── intel ─────────────────────────────────────────────────────── */

function IntelBlock({ intel }: { intel: PhaseIntelligenceEntry }) {
  const isMaxExposure = /maximum exposure/i.test(intel.payment_status);
  return (
    <div className="mt-4 space-y-3">
      <div
        className={`rounded-md border p-3 ${
          isMaxExposure
            ? "border-danger-100 bg-danger-50"
            : "border-s100 bg-s100/60"
        }`}
      >
        <div
          className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
            isMaxExposure ? "text-danger-500" : "text-ink-muted"
          }`}
        >
          Payment status
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
          {intel.payment_status}
        </p>
      </div>
      <div className="rounded-md border border-brand-100 bg-brand-50/60 p-3">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
          Leverage position
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
          {intel.leverage_position}
        </p>
      </div>

      <BulletList
        label="Key risks"
        icon={<AlertTriangle className="h-3 w-3" />}
        items={intel.key_risks}
        tone="caution"
      />
      <BulletList
        label="Key actions"
        icon={<ListChecks className="h-3 w-3" />}
        items={intel.key_actions}
        tone="brand"
      />
    </div>
  );
}

function BulletList({
  label,
  icon,
  items,
  tone,
}: {
  label: string;
  icon: React.ReactNode;
  items: string[];
  tone: "caution" | "brand";
}) {
  if (items.length === 0) return null;
  const labelColor = tone === "caution" ? "text-caution-700" : "text-brand-700";
  const dotColor = tone === "caution" ? "bg-caution-500" : "bg-brand-500";
  return (
    <div>
      <div
        className={`mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] ${labelColor}`}
      >
        {icon} {label} · {items.length}
      </div>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <span className={`mt-1.5 h-1.5 w-1.5 flex-none rounded-full ${dotColor}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── exported helpers (consumed by trigger rows / cards) ───────── */

export function derivePhaseStatus(
  p: WorkflowPhase,
  today: Date,
  explicitlyDone: boolean,
  allTasksDone: boolean,
): PhaseStatus {
  if (explicitlyDone || allTasksDone) return "done";
  if (!p.start_date) return "upcoming";
  const start = new Date(p.start_date);
  const end = p.end_date ? new Date(p.end_date) : null;
  if (end && end < today) return "done";
  if (start <= today && (!end || end >= today)) return "active";
  return "upcoming";
}

export function leverageVariant(position: string): {
  variant: "danger" | "caution" | "brand" | "success" | "neutral";
  label: string;
} {
  const upper = position.toUpperCase();
  if (upper.startsWith("HIGH")) return { variant: "success", label: "HIGH" };
  if (upper.startsWith("MEDIUM-HIGH")) return { variant: "brand", label: "MED-HIGH" };
  if (upper.startsWith("DECLINING")) return { variant: "caution", label: "DECLINING" };
  if (upper.startsWith("MEDIUM")) return { variant: "caution", label: "MEDIUM" };
  if (upper.startsWith("LOW")) return { variant: "danger", label: "LOW" };
  return { variant: "neutral", label: upper.split(/\s+|—/)[0] || "—" };
}

export function synthesisePhaseFromIntel(
  intel: PhaseIntelligenceEntry,
): WorkflowPhase {
  return {
    name: intel.phase,
    start_date: "",
    end_date: null,
    duration: intel.week,
    tasks: [],
  };
}

export default PhaseDetailSheet;
