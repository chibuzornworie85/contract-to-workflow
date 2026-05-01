import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Check, Code2, Download, FileText, ListChecks, Send } from "lucide-react";
import { useCopiedFlash } from "@/lib/use-copied-flash";
import { toast } from "sonner";
import type { Contract, WorkflowPhase, WorkflowTask } from "@/types/contract";
import { listConnections, INTEGRATIONS } from "@/lib/api/integrations";
import {
  isTaskComplete,
  subscribe as subscribeCompletion,
} from "@/lib/api/completion";
import { pushAllPhasesToTool } from "@/features/plan/push-tasks";

interface TaskExportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: Contract;
}

/**
 * Universal task-export drawer. Shows the engagement's phase×task breakdown
 * and offers four ways out:
 *  1. Copy as Markdown — universal, paste-into-Notion-or-Linear-or-anything
 *  2. Copy as CSV — drop into a spreadsheet or import into Asana / Trello
 *  3. Download as JSON — full structured data for power users
 *  4. Push to a connected PM tool (Linear, Asana, Trello, ClickUp, Jira, Monday)
 *
 * The export is the moment a freelancer realises Fivani isn't trying to
 * replace their PM tool — it's the smart layer that feeds it.
 */
export function TaskExportSheet({
  open,
  onOpenChange,
  contract,
}: TaskExportSheetProps) {
  const phases = contract.workflow?.phases ?? [];
  const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);

  // Track completion to render check-state and to pass it through to exports
  const [completionTick, setCompletionTick] = useState(0);
  useEffect(() => subscribeCompletion(() => setCompletionTick((t) => t + 1)), []);
  void completionTick;

  const completedCount = phases.reduce(
    (acc, p, pIdx) =>
      acc +
      p.tasks.filter((_t, tIdx) =>
        isTaskComplete(contract.contract_id, pIdx, tIdx),
      ).length,
    0,
  );

  const connections = listConnections();
  const projectIntegrations = INTEGRATIONS.filter(
    (i) => i.category === "project",
  );

  function handleCopy(format: "markdown" | "csv" | "json") {
    const text =
      format === "markdown"
        ? toMarkdown(contract)
        : format === "csv"
          ? toCsv(contract)
          : JSON.stringify(toExportShape(contract), null, 2);
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        toast.success(`Copied ${format.toUpperCase()} to clipboard`, {
          description: `${totalTasks} tasks across ${phases.length} phases.`,
        });
      })
      .catch(() => {
        toast.error("Couldn't copy", {
          description: "Clipboard access was denied.",
        });
      });
  }

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(toExportShape(contract), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filenameFor(contract, "json");
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Tasks downloaded", {
      description: filenameFor(contract, "json"),
    });
  }

  function handlePush(integrationId: string) {
    pushAllPhasesToTool(contract, integrationId);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-2xl">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="brand" size="sm" className="gap-1">
              <ListChecks className="h-3 w-3" /> Tasks export
            </Badge>
            <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
              {completedCount}/{totalTasks} done · {phases.length}{" "}
              {pluralize("phase", phases.length)}
            </span>
          </div>
          <SheetTitle className="font-display text-xl text-left">
            Push your roadmap to where you actually work.
          </SheetTitle>
          <SheetDescription className="text-left">
            Fivani isn't your PM tool — it's the layer that feeds it. Copy as
            Markdown / CSV / JSON, or push directly into a connected project
            tool below.
          </SheetDescription>
        </SheetHeader>

        {/* ── Universal formats ───────────────────────────────────── */}
        <div className="mt-5">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            Formats
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <FormatCard
              label="Markdown"
              hint="Paste into Notion, Obsidian, anywhere."
              icon={<FileText className="h-4 w-4" />}
              onClick={() => handleCopy("markdown")}
              ctaLabel="Copy"
            />
            <FormatCard
              label="CSV"
              hint="Spreadsheet, Asana / Trello import."
              icon={<ListChecks className="h-4 w-4" />}
              onClick={() => handleCopy("csv")}
              ctaLabel="Copy"
            />
            <FormatCard
              label="JSON"
              hint="Full structured data."
              icon={<Code2 className="h-4 w-4" />}
              onClick={handleDownloadJson}
              ctaLabel="Download"
            />
          </div>
        </div>

        {/* ── Project tools ──────────────────────────────────────── */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
              Push to project tracker
            </div>
            <span className="text-[10px] uppercase tracking-wider text-ink-faint">
              {connections.filter((c) =>
                projectIntegrations.some((p) => p.id === c.id),
              ).length}{" "}
              connected
            </span>
          </div>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {projectIntegrations.map((p) => {
              const connected = connections.some((c) => c.id === p.id);
              return (
                <li key={p.id}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => handlePush(p.id)}
                        disabled={!connected}
                        className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                          connected
                            ? "border-s200 bg-white shadow-soft hover:border-brand-100 hover:bg-brand-50/40"
                            : "cursor-not-allowed border-dashed border-s200 bg-s100/30 opacity-60"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 flex-none items-center justify-center rounded-md text-[14px] font-bold text-white"
                          style={{ background: p.accent }}
                        >
                          {p.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-ink">
                              {p.name}
                            </span>
                            {connected ? (
                              <Badge variant="success" size="sm">
                                Connected
                              </Badge>
                            ) : (
                              <Badge variant="neutral" size="sm">
                                Not connected
                              </Badge>
                            )}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                            {p.description}
                          </div>
                        </div>
                        {connected && (
                          <Send className="h-3.5 w-3.5 flex-none text-brand-700" />
                        )}
                      </button>
                    </TooltipTrigger>
                    {!connected && (
                      <TooltipContent className="text-[11px]">
                        Connect {p.name} from Integrations to enable one-click push.
                      </TooltipContent>
                    )}
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>

        {/* ── Phase preview ──────────────────────────────────────── */}
        <div className="mt-6">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            What gets exported
          </div>
          <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
            <ol>
              {phases.map((p, i) => (
                <PhaseSummaryRow
                  key={i}
                  contractId={contract.contract_id}
                  phase={p}
                  phaseIndex={i}
                  isLast={i === phases.length - 1}
                />
              ))}
            </ol>
          </Card>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function FormatCard({
  label,
  hint,
  icon,
  onClick,
  ctaLabel,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  onClick: () => void;
  ctaLabel: string;
}) {
  // Inline "Copied ✓" / "Saved ✓" flash so the button itself confirms the
  // action — toasts alone leave the button looking unchanged after click.
  const [flashed, flash] = useCopiedFlash(1500);
  const flashLabel = ctaLabel === "Download" ? "Saved" : "Copied";
  return (
    <button
      type="button"
      onClick={() => {
        onClick();
        flash();
      }}
      className={`flex flex-col gap-1.5 rounded-lg border p-3 text-left shadow-soft transition-colors ${
        flashed
          ? "border-success-100 bg-success-50/60"
          : "border-s200 bg-white hover:border-brand-100 hover:bg-brand-50/40"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          {icon}
          {label}
        </span>
        <span
          key={flashed ? "flashed" : "idle"}
          className={`inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wider transition-colors motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200 ${
            flashed ? "text-success-500" : "text-brand-700"
          }`}
        >
          {flashed ? (
            <>
              <Check className="h-3 w-3" strokeWidth={3} /> {flashLabel}
            </>
          ) : (
            <>
              {ctaLabel === "Download" ? <Download className="h-3 w-3" /> : null}
              {ctaLabel}
            </>
          )}
        </span>
      </div>
      <span className="text-[11.5px] text-ink-muted">{hint}</span>
    </button>
  );
}

function PhaseSummaryRow({
  contractId,
  phase,
  phaseIndex,
  isLast,
}: {
  contractId: string;
  phase: WorkflowPhase;
  phaseIndex: number;
  isLast: boolean;
}) {
  const completed = phase.tasks.filter((_t, tIdx) =>
    isTaskComplete(contractId, phaseIndex, tIdx),
  ).length;
  const total = phase.tasks.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <li className={isLast ? "" : "border-b border-s100"}>
      <div className="flex items-center gap-3 px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-ink">{phase.name}</div>
          <div className="text-[10.5px] uppercase tracking-wider text-ink-muted">
            {phase.duration} ·{" "}
            {total} task{total === 1 ? "" : "s"} · {completed}/{total} done
          </div>
        </div>
        <div className="w-20">
          <div className="h-1.5 overflow-hidden rounded-full bg-s100">
            <div
              className="h-full bg-success-500 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </li>
  );
}

/* ── format helpers ──────────────────────────────────────────────── */

function toExportShape(contract: Contract) {
  const fin = contract.extraction.financial;
  return {
    engagement: {
      id: contract.contract_id,
      title: contract.extraction.obligations.deliverables?.[0]?.name ?? "Engagement",
      currency: fin.currency,
      total_value: fin.total_value,
    },
    parties: contract.extraction.parties.map((p) => ({
      name: p.name,
      role: p.role,
      email: p.email,
    })),
    phases: (contract.workflow?.phases ?? []).map((phase, phaseIndex) => ({
      name: phase.name,
      duration: phase.duration,
      start_date: phase.start_date,
      end_date: phase.end_date,
      description: phase.description,
      tasks: phase.tasks.map((t, taskIndex) => ({
        name: t.name,
        duration: t.duration,
        assignee: t.assignee,
        dependencies: t.dependencies,
        deliverable_id: t.deliverable_id,
        done: isTaskComplete(contract.contract_id, phaseIndex, taskIndex),
      })),
    })),
    exported_at: new Date().toISOString(),
    exported_by: "Fivani",
  };
}

function toMarkdown(contract: Contract): string {
  const fin = contract.extraction.financial;
  const phases = contract.workflow?.phases ?? [];
  const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);
  const lines: string[] = [];
  const title =
    contract.extraction.obligations.deliverables?.[0]?.name ?? "Engagement roadmap";
  lines.push(`# ${title}`);
  lines.push("");
  lines.push(
    `_${phases.length} ${pluralize("phase", phases.length)} · ${totalTasks} ${pluralize("task", totalTasks)} · value ${formatMoneyShort(fin.total_value, fin.currency)}_`,
  );
  lines.push("");
  phases.forEach((phase, phaseIndex) => {
    lines.push(`## ${phase.name}`);
    lines.push(
      `_${phase.duration}${phase.start_date ? ` · starts ${phase.start_date}` : ""}${phase.end_date ? ` · ends ${phase.end_date}` : ""}_`,
    );
    if (phase.description) {
      lines.push("");
      lines.push(phase.description);
    }
    lines.push("");
    phase.tasks.forEach((task, taskIndex) => {
      const checked = isTaskComplete(
        contract.contract_id,
        phaseIndex,
        taskIndex,
      );
      lines.push(formatTaskMarkdown(task, checked));
    });
    lines.push("");
  });
  lines.push("---");
  lines.push(
    `_Exported from Fivani · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}_`,
  );
  return lines.join("\n");
}

function formatTaskMarkdown(task: WorkflowTask, done: boolean): string {
  const box = done ? "x" : " ";
  const meta: string[] = [];
  if (task.duration) meta.push(task.duration);
  if (task.assignee) meta.push(`@${task.assignee}`);
  return `- [${box}] **${task.name}**${meta.length ? ` _(${meta.join(" · ")})_` : ""}`;
}

function toCsv(contract: Contract): string {
  const phases = contract.workflow?.phases ?? [];
  const rows: string[][] = [
    ["Phase", "Task", "Duration", "Assignee", "Deliverable", "Dependencies", "Done"],
  ];
  phases.forEach((phase, phaseIndex) => {
    phase.tasks.forEach((t, taskIndex) => {
      rows.push([
        phase.name,
        t.name,
        t.duration ?? "",
        t.assignee ?? "",
        t.deliverable_id ?? "",
        (t.dependencies ?? []).join("; "),
        isTaskComplete(contract.contract_id, phaseIndex, taskIndex) ? "yes" : "no",
      ]);
    });
  });
  return rows.map((r) => r.map(csvEscape).join(",")).join("\n");
}

function csvEscape(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

function filenameFor(contract: Contract, ext: string): string {
  const slug =
    (contract.extraction.obligations.deliverables?.[0]?.name ?? "engagement")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "engagement";
  return `fivani-tasks-${slug}.${ext}`;
}

function formatMoneyShort(amount: number | null, currency: string): string {
  if (amount == null) return "—";
  const sym =
    currency === "NGN" ? "₦" : currency === "USD" ? "$" : currency === "GBP" ? "£" : `${currency} `;
  return `${sym}${amount.toLocaleString("en-GB")}`;
}

function pluralize(word: string, n: number): string {
  return n === 1 ? word : `${word}s`;
}

export default TaskExportSheet;
