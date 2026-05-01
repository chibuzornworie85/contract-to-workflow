import { useEffect, useState, useMemo } from "react";
import type {
  Contract,
  Clause,
  Obligation,
  Party,
  PlaybookScenario,
  WorkflowPhase,
  WorkflowTask,
} from "@/types/contract";
import type { TabId } from "@/features/workspace/types";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Search } from "lucide-react";

interface SearchCommandProps {
  contract: Contract;
  onNavigate: (tab: TabId) => void;
}

interface IndexedItem {
  id: string;
  label: string;
  hint?: string;
  tab: TabId;
  group: "Parties" | "Tasks" | "Clauses" | "Obligations" | "Scenarios";
  searchable: string;
}

export function SearchCommand({ contract, onNavigate }: SearchCommandProps) {
  const [open, setOpen] = useState(false);

  // ⌘K (or Ctrl+K on non-Mac) toggles the palette
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => buildIndex(contract), [contract]);
  const groups: IndexedItem["group"][] = [
    "Tasks",
    "Parties",
    "Clauses",
    "Obligations",
    "Scenarios",
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-auto flex max-w-[360px] flex-1 cursor-pointer items-center gap-2 rounded-[9px] border border-s200 bg-white px-3 py-1.5 text-[13px] text-ink-muted shadow-soft transition-colors hover:border-s300"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Search clauses, parties, obligations…</span>
        <kbd className="ml-auto rounded border border-s200 bg-s100 px-1.5 py-px font-mono text-[10px] text-ink-faint">
          ⌘K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search the engagement"
        description="Search clauses, parties, obligations, and scenarios."
      >
        <Command
          /* Score label matches higher than body matches — see scorer below. */
          filter={scoreItem}
        >
          <CommandInput placeholder="Try “termination”, “invoice”, or “scope”…" />
          <CommandList>
            <CommandEmpty>
              <div className="py-2">
                <div className="text-[13px] text-ink-soft">No matches yet.</div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  Try a broader query — search runs across clauses, party names,
                  obligations, and contingency scenarios.
                </div>
              </div>
            </CommandEmpty>
            {groups.map((group) => {
              const groupItems = items.filter((i) => i.group === group);
              if (groupItems.length === 0) return null;
              return (
                <CommandGroup key={group} heading={group}>
                  {groupItems.map((item) => (
                    <CommandItem
                      key={item.id}
                      /* Encode label vs body so the scorer can weight them differently. */
                      value={`${item.label}|${item.searchable}`}
                      onSelect={() => {
                        onNavigate(item.tab);
                        setOpen(false);
                      }}
                    >
                      <div className="flex flex-1 flex-col">
                        <span className="text-[13px] text-ink">{item.label}</span>
                        {item.hint && (
                          <span className="text-[11px] text-ink-muted">{item.hint}</span>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              );
            })}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

/**
 * cmdk filter scorer.
 * `value` is the literal "label|searchable" we set on each item.
 * Returns 0–1: 0 hides, 1 is best match. Label matches dominate body matches.
 */
function scoreItem(value: string, search: string): number {
  if (!search) return 1;
  const q = search.toLowerCase();
  const [labelRaw = "", bodyRaw = ""] = value.split("|");
  const label = labelRaw.toLowerCase();
  const body = bodyRaw.toLowerCase();

  // Exact label start — highest score
  if (label.startsWith(q)) return 1;
  // Word-boundary label match — strong
  if (new RegExp(`\\b${escape(q)}`).test(label)) return 0.9;
  // Substring inside label — good
  if (label.includes(q)) return 0.7;
  // Body match — significantly demoted
  if (body.includes(q)) return 0.35;
  return 0;
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildIndex(contract: Contract): IndexedItem[] {
  const out: IndexedItem[] = [];

  contract.extraction.parties.forEach((p: Party, i) => {
    out.push({
      id: `party-${i}`,
      label: p.name,
      hint: p.role,
      tab: "contract",
      group: "Parties",
      searchable: `${p.name} ${p.role} ${p.address ?? ""} ${p.email ?? ""}`,
    });
  });

  // Workflow tasks — surface every task with its phase as the hint so the
  // user can find work by name or by who owns it. Picking jumps to Timeline
  // tab where the phase row drilldown lives.
  const phases = (contract.workflow?.phases ?? []) as WorkflowPhase[];
  phases.forEach((phase, phaseIndex) => {
    phase.tasks.forEach((t: WorkflowTask, taskIndex) => {
      out.push({
        id: `task-${phaseIndex}-${taskIndex}`,
        label: t.name,
        hint: `${phase.name} · ${t.assignee}`,
        tab: "chart",
        group: "Tasks",
        searchable: `${t.name} ${t.assignee} ${phase.name} ${t.duration ?? ""} ${t.deliverable_id ?? ""} ${(t.dependencies ?? []).join(" ")}`,
      });
    });
  });

  contract.extraction.clauses.clauses.forEach((c: Clause, i) => {
    out.push({
      id: `clause-${i}`,
      label: c.title,
      hint: c.type,
      tab: "contract",
      group: "Clauses",
      searchable: `${c.title} ${c.content} ${c.implications}`,
    });
  });

  contract.extraction.obligations.obligations.forEach((o: Obligation, i) => {
    out.push({
      id: `obligation-${i}`,
      label: o.obligation,
      hint: typeof o.party === "string" ? o.party : undefined,
      tab: "contract",
      group: "Obligations",
      searchable: `${o.obligation} ${o.party} ${o.consequences ?? ""}`,
    });
  });

  (contract.intelligence?.contingency_playbook ?? []).forEach(
    (s: PlaybookScenario, i) => {
      out.push({
        id: `scenario-${i}`,
        label: s.scenario,
        hint: `Likelihood: ${s.likelihood}`,
        tab: "playbook",
        group: "Scenarios",
        searchable: `${s.scenario} ${s.trigger} ${s.response_steps.join(" ")}`,
      });
    },
  );

  return out;
}
