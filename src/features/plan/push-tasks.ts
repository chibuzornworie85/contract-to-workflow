/**
 * Shared "push tasks to a PM tool" logic, used by:
 *   - `TaskExportSheet` for the full-engagement push
 *   - `TasksOverview` for the per-phase inline push
 *
 * In production these handlers would call the integration's API. For now we
 * simulate with a toast + activity-log entry — the same pattern the rest of
 * the app uses for connected-integration actions.
 */

import { toast } from "sonner";
import { logActivity } from "@/lib/api/activity";
import {
  INTEGRATIONS,
  isConnected,
  type IntegrationDef,
} from "@/lib/api/integrations";
import type { Contract, WorkflowPhase } from "@/types/contract";

/** Push every phase's tasks. */
export function pushAllPhasesToTool(
  contract: Contract,
  toolId: string,
): boolean {
  const def = INTEGRATIONS.find((i) => i.id === toolId);
  if (!def) return false;
  if (!isConnected(toolId)) {
    toast.info(`Connect ${def.name} first`, {
      description: "Open Integrations from the sidebar to connect.",
    });
    return false;
  }
  const phases = contract.workflow?.phases ?? [];
  const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);
  const nextPhaseName = phases.find((p) => p.tasks.length > 0)?.name;
  logActivity({
    contractId: contract.contract_id,
    kind: "engagement.uploaded",
    message: `Tasks pushed to ${def.name}`,
    detail: `${totalTasks} tasks across ${phases.length} ${pluralize("phase", phases.length)}.`,
  });
  // Vary the toast copy a little so the freelancer feels momentum, not a bot.
  toast.success(buildAllPushToast(def.name, totalTasks, phases.length), {
    description: nextPhaseName
      ? `Start with ${nextPhaseName} — your first phase is already loaded.`
      : `Open ${def.name} and assign your team.`,
  });
  return true;
}

/** Push a single phase's tasks. */
export function pushPhaseToTool(
  contract: Contract,
  phase: WorkflowPhase,
  toolId: string,
): boolean {
  const def = INTEGRATIONS.find((i) => i.id === toolId);
  if (!def) return false;
  if (!isConnected(toolId)) {
    toast.info(`Connect ${def.name} first`, {
      description: "Open Integrations from the sidebar to connect.",
    });
    return false;
  }
  const n = phase.tasks.length;
  const firstAssignee = phase.tasks[0]?.assignee;
  logActivity({
    contractId: contract.contract_id,
    kind: "engagement.uploaded",
    message: `${phase.name} pushed to ${def.name}`,
    detail: `${n} ${pluralize("task", n)} created in ${def.name}.`,
  });
  toast.success(buildPhasePushToast(phase.name, def.name, n), {
    description: firstAssignee
      ? `${n} ${pluralize("task", n)} ready. ${firstAssignee} owns the first one.`
      : `Open ${def.name} to assign and start.`,
  });
  return true;
}

/** Pick a varied success line for "all phases pushed". Same data, different cadence. */
function buildAllPushToast(
  toolName: string,
  taskCount: number,
  phaseCount: number,
): string {
  const variants = [
    `${taskCount} ${pluralize("task", taskCount)} just landed in ${toolName}.`,
    `Roadmap loaded into ${toolName}.`,
    `${toolName} now has your ${phaseCount}-phase plan.`,
    `Pushed to ${toolName} · ${taskCount} ${pluralize("task", taskCount)}.`,
  ];
  return variants[Math.floor(Math.random() * variants.length)]!;
}

/** Pick a varied success line for a single-phase push. */
function buildPhasePushToast(
  phaseName: string,
  toolName: string,
  taskCount: number,
): string {
  const variants = [
    `${phaseName} → ${toolName}`,
    `${phaseName} loaded into ${toolName}.`,
    `${taskCount} ${pluralize("task", taskCount)} for ${phaseName} are in ${toolName}.`,
  ];
  return variants[Math.floor(Math.random() * variants.length)]!;
}

/** All connected integrations in the `project` category. */
export function listConnectedProjectTools(
  connectionIds: string[],
): IntegrationDef[] {
  return INTEGRATIONS.filter(
    (i) => i.category === "project" && connectionIds.includes(i.id),
  );
}

function pluralize(word: string, n: number): string {
  return n === 1 ? word : `${word}s`;
}
