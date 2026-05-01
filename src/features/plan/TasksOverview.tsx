import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ArrowUpRight, ListChecks, Send } from "lucide-react";
import type { Contract, WorkflowPhase } from "@/types/contract";
import {
  isTaskComplete,
  isPhaseComplete,
  subscribe as subscribeCompletion,
} from "@/lib/api/completion";
import {
  listConnections,
  type IntegrationConnection,
  type IntegrationDef,
} from "@/lib/api/integrations";
import TaskExportSheet from "@/features/plan/TaskExportSheet";
import {
  listConnectedProjectTools,
  pushPhaseToTool,
} from "@/features/plan/push-tasks";

interface TasksOverviewProps {
  contract: Contract;
}

/**
 * Plan-tab card surfacing the workflow's phase × task breakdown with completion
 * progress and a single dominant CTA: "Export tasks". The CTA opens
 * TaskExportSheet which offers Markdown / CSV / JSON / push-to-PM-tool.
 *
 * Each phase row also gets an inline "↗" action when one or more project tools
 * are connected — one-click push of that phase's tasks alone.
 *
 * Lives in the right rail so it sits next to the Now-tab narrative without
 * stealing attention from NextBestAction.
 */
export function TasksOverview({ contract }: TasksOverviewProps) {
  const phases = contract.workflow?.phases ?? [];
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  useEffect(() => subscribeCompletion(() => force((n) => n + 1)), []);
  const [connections, setConnections] = useState<IntegrationConnection[]>(() =>
    listConnections(),
  );
  // Refresh connection state when the export sheet closes — covers the case
  // where the user popped over to Integrations and connected something.
  useEffect(() => {
    if (!open) setConnections(listConnections());
  }, [open]);

  if (phases.length === 0) return null;

  const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);
  const completedTasks = phases.reduce(
    (acc, p, pIdx) =>
      acc +
      p.tasks.filter((_t, tIdx) =>
        isTaskComplete(contract.contract_id, pIdx, tIdx),
      ).length,
    0,
  );
  const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const projectTools = listConnectedProjectTools(connections.map((c) => c.id));

  return (
    <>
      <Card className="bg-white p-4 ring-s200 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
              <ListChecks className="h-3 w-3" /> Tasks &amp; phases
            </div>
            <h3 className="mt-0.5 font-display text-[15px] font-bold leading-tight text-ink">
              {totalTasks} {totalTasks === 1 ? "task" : "tasks"} across{" "}
              {phases.length} {phases.length === 1 ? "phase" : "phases"}
            </h3>
          </div>
          <Badge variant={pct === 100 ? "success" : pct > 0 ? "brand" : "neutral"} size="sm">
            {pct}%
          </Badge>
        </div>

        {/* Phase ladder — compact rows so the rail card stays tight. */}
        <ul className="mt-3 space-y-1">
          {phases.map((p, i) => (
            <PhaseLine
              key={i}
              contract={contract}
              phase={p}
              phaseIndex={i}
              connectedTools={projectTools}
            />
          ))}
        </ul>

        <Button
          onClick={() => setOpen(true)}
          className="mt-4 w-full justify-center gap-1.5"
        >
          <Send className="h-3.5 w-3.5" /> Export tasks
        </Button>
        {projectTools.length > 0 ? (
          <p className="mt-1.5 text-center text-[10.5px] text-ink-muted">
            One-click push to{" "}
            {projectTools.map((t) => t.name).join(" · ")}.
          </p>
        ) : (
          <p className="mt-1.5 text-center text-[10.5px] text-ink-muted">
            Markdown · CSV · JSON · or push to a connected PM tool.
          </p>
        )}
      </Card>

      <TaskExportSheet open={open} onOpenChange={setOpen} contract={contract} />
    </>
  );
}

function PhaseLine({
  contract,
  phase,
  phaseIndex,
  connectedTools,
}: {
  contract: Contract;
  phase: WorkflowPhase;
  phaseIndex: number;
  connectedTools: IntegrationDef[];
}) {
  const completed = phase.tasks.filter((_t, tIdx) =>
    isTaskComplete(contract.contract_id, phaseIndex, tIdx),
  ).length;
  const total = phase.tasks.length;
  const phaseDone = isPhaseComplete(contract.contract_id, phaseIndex);
  const pct = phaseDone
    ? 100
    : total > 0
      ? Math.round((completed / total) * 100)
      : 0;
  // Layout adapts: when project tools are connected, we add an action column at
  // the right; without it, the row collapses back to phase / bar / count.
  const hasAction = connectedTools.length > 0;
  return (
    <li
      className={`grid items-center gap-2 ${
        hasAction
          ? "grid-cols-[1fr_36px_28px_18px]"
          : "grid-cols-[1fr_44px_28px]"
      }`}
    >
      <span
        className="truncate text-[11.5px] font-semibold text-ink-soft"
        title={phase.name}
      >
        {phase.name}
      </span>
      <div className="h-1.5 overflow-hidden rounded-full bg-s100">
        <div
          className={`h-full transition-all ${pct === 100 ? "bg-success-500" : "bg-brand-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-right text-[10.5px] font-mono text-ink-muted">
        {completed}/{total}
      </span>
      {hasAction && (
        <PhasePushAction
          contract={contract}
          phase={phase}
          tools={connectedTools}
        />
      )}
    </li>
  );
}

/**
 * Inline "↗" action at the right of a phase row.
 * - 1 connected tool → direct button (single click to push).
 * - 2+ connected tools → DropdownMenu so the user picks the destination.
 */
function PhasePushAction({
  contract,
  phase,
  tools,
}: {
  contract: Contract;
  phase: WorkflowPhase;
  tools: IntegrationDef[];
}) {
  if (tools.length === 1) {
    const t = tools[0]!;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`Push ${phase.name} to ${t.name}`}
            onClick={() => pushPhaseToTool(contract, phase, t.id)}
            className="flex h-5 w-5 items-center justify-center rounded text-ink-faint transition-colors hover:bg-brand-50 hover:text-brand-700"
          >
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="text-[11px]">
          Push to {t.name}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Push ${phase.name} to a project tool`}
          className="flex h-5 w-5 items-center justify-center rounded text-ink-faint transition-colors hover:bg-brand-50 hover:text-brand-700 data-[state=open]:bg-brand-50 data-[state=open]:text-brand-700"
        >
          <ArrowUpRight className="h-3 w-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="px-3 py-2 text-[10px] uppercase tracking-wider text-ink-faint">
          Push “{phase.name}” to
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {tools.map((t) => (
          <DropdownMenuItem
            key={t.id}
            onSelect={() => pushPhaseToTool(contract, phase, t.id)}
            className="gap-2"
          >
            <span
              aria-hidden="true"
              className="flex h-5 w-5 flex-none items-center justify-center rounded text-[10px] font-bold text-white"
              style={{ background: t.accent }}
            >
              {t.icon}
            </span>
            <span className="flex-1 text-[12.5px] font-semibold">{t.name}</span>
            <span className="text-[10px] text-ink-faint">
              {phase.tasks.length}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default TasksOverview;
