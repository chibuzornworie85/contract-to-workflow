import { useEffect, useState } from "react";
import type { Contract, Deliverable, Milestone } from "@/types/contract";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditableDate } from "@/components/ui/editable-date";
import {
  generateId,
  listCriteria,
  resetCriteria,
  saveCriteria,
  subscribe,
  type CriterionRecord,
  type CriterionStatus,
} from "@/lib/api/criteria";
import { logActivity } from "@/lib/api/activity";

interface DeliverablesSectionProps {
  contract: Contract;
  deliverables: Deliverable[];
  milestones?: Milestone[];
  scopeBullets?: string[];
}

export function DeliverablesSection({
  contract,
  deliverables,
  milestones = [],
  scopeBullets = [],
}: DeliverablesSectionProps) {
  if (deliverables.length === 0) return null;
  const main = deliverables[0]!;
  const criticalPath = new Set(contract.workflow?.critical_path ?? []);
  const criticalPathBasis = contract.workflow?.critical_path_basis;

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Deliverables
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          What's being produced
        </h3>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <DeliverableCard
            contract={contract}
            deliverable={main}
            index={0}
            onCriticalPath={criticalPath.has(main.id)}
            criticalPathBasis={criticalPathBasis}
          />
          <PreDeliveryChecklist deliveryDate={main.due_date} />
        </div>
        <KeyDatesAside
          contractId={contract.contract_id}
          milestones={milestones}
          scopeBullets={scopeBullets}
        />
      </div>

      {deliverables.slice(1).map((d, i) => (
        <DeliverableCard
          key={d.id}
          contract={contract}
          deliverable={d}
          index={i + 1}
          onCriticalPath={criticalPath.has(d.id)}
          criticalPathBasis={criticalPathBasis}
        />
      ))}
    </section>
  );
}

function DeliverableCard({
  contract,
  deliverable,
  index = 0,
  onCriticalPath = false,
  criticalPathBasis,
}: {
  contract: Contract;
  deliverable: Deliverable;
  index?: number;
  onCriticalPath?: boolean;
  criticalPathBasis?: string;
}) {
  const duePath = `extraction.obligations.deliverables.${index}.due_date`;
  return (
    <Card
      className={`bg-white p-5 shadow-soft ${
        onCriticalPath ? "ring-2 ring-danger-200" : "ring-s200"
      }`}
    >
      <div className="rounded-lg border border-s200 bg-s100/50 p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge variant="brand" size="sm">Deliverable</Badge>
          <span className="font-mono text-[11px] text-ink-muted">{deliverable.id}</span>
          {deliverable.sequence_order && (
            <span className="text-[10px] text-ink-faint">· seq {deliverable.sequence_order}</span>
          )}
          {onCriticalPath && (
            <Badge
              variant="danger"
              size="sm"
              title={`On the critical path${criticalPathBasis ? ` (${criticalPathBasis})` : ""} — slipping this delays the project end date.`}
            >
              Critical path
            </Badge>
          )}
        </div>
        <div className="text-[14px] font-semibold text-ink">{deliverable.name}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11.5px] text-ink-muted">
          <span>Due:</span>
          <EditableDate
            contractId={contract.contract_id}
            path={duePath}
            value={deliverable.due_date}
            original={deliverable.due_date}
            label={`Due date · ${deliverable.name}`}
          />
          <span>· Owner:</span>
          <b className="font-semibold text-ink">{deliverable.responsible_party}</b>
          {deliverable.linked_payment && (
            <>
              <span>· Links to</span>
              <b className="font-mono text-[11.5px] text-ink">{deliverable.linked_payment}</b>
            </>
          )}
        </div>
      </div>

      <AcceptanceCriteria contract={contract} deliverable={deliverable} />
    </Card>
  );
}

function AcceptanceCriteria({
  contract,
  deliverable,
}: {
  contract: Contract;
  deliverable: Deliverable;
}) {
  const contractId = contract.contract_id;
  const [items, setItems] = useState<CriterionRecord[]>(() =>
    initialCriteria(contractId, deliverable),
  );
  const [editingId, setEditingId] = useState<string | null>(null);

  // Re-read from store on external changes
  useEffect(() => {
    const refresh = () => {
      const stored = listCriteria(contractId, deliverable.id);
      if (stored) setItems(stored);
    };
    return subscribe(refresh);
  }, [contractId, deliverable.id]);

  function persist(next: CriterionRecord[]) {
    setItems(next);
    saveCriteria(contractId, deliverable.id, next);
  }

  function addCriterion() {
    const next: CriterionRecord = {
      id: generateId(),
      title: "New criterion",
      source: "Added by you",
      status: "OPEN",
      body: "",
    };
    persist([...items, next]);
    setEditingId(next.id);
    logActivity({
      contractId,
      kind: "criteria.added",
      message: `Acceptance criterion added`,
      detail: deliverable.name,
    });
  }

  function updateCriterion(id: string, patch: Partial<CriterionRecord>) {
    const next = items.map((c) => (c.id === id ? { ...c, ...patch } : c));
    persist(next);
    logActivity({
      contractId,
      kind: "criteria.updated",
      message: `Acceptance criterion updated`,
    });
  }

  function removeCriterion(id: string) {
    const removed = items.find((c) => c.id === id);
    persist(items.filter((c) => c.id !== id));
    if (editingId === id) setEditingId(null);
    logActivity({
      contractId,
      kind: "criteria.removed",
      message: `Removed: ${removed?.title ?? "criterion"}`,
    });
  }

  function resetToDefaults() {
    if (!confirm("Reset to the inferred default criteria?")) return;
    resetCriteria(contractId, deliverable.id);
    setItems(defaultCriteria(deliverable));
    setEditingId(null);
    toast.info("Acceptance criteria reset to defaults.");
  }

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-baseline justify-between">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Acceptance criteria · proposed
        </div>
        <button
          type="button"
          onClick={resetToDefaults}
          className="text-[10.5px] font-semibold text-ink-faint underline-offset-2 hover:text-ink-soft hover:underline"
        >
          Reset to defaults
        </button>
      </div>
      <p className="mb-3 text-[12px] text-ink-soft">
        Contract specifies none. Edit the proposed criteria, add new ones, then
        send the locked list for written sign-off. Changes persist in your browser.
      </p>
      <ol className="space-y-2.5">
        {items.map((c, i) => (
          <CriterionRow
            key={c.id}
            item={c}
            index={i + 1}
            isEditing={editingId === c.id}
            onEdit={() => setEditingId(c.id)}
            onCancel={() => setEditingId(null)}
            onSave={(patch) => {
              updateCriterion(c.id, patch);
              setEditingId(null);
            }}
            onRemove={() => removeCriterion(c.id)}
          />
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={addCriterion}
          className="gap-1 text-[12px]"
        >
          <Plus className="h-3.5 w-3.5" /> Add criterion
        </Button>
        <Button
          size="sm"
          className="text-[12px]"
          onClick={() => {
            logActivity({
              contractId,
              kind: "deliverable.signoff.sent",
              message: `Sent acceptance criteria for sign-off`,
              detail: deliverable.name,
            });
            toast.success("Sent for sign-off", {
              description: "Would route through your connected email integration.",
            });
          }}
        >
          Send for sign-off
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-[12px]"
          onClick={() => {
            const text = items
              .map((it, i) => `${i + 1}. ${it.title}\n   ${it.body}`)
              .join("\n\n");
            void navigator.clipboard.writeText(text).then(
              () => toast.success("Acceptance criteria copied as email-ready text"),
              () => toast.error("Couldn't copy"),
            );
          }}
        >
          Copy as email
        </Button>
      </div>
    </div>
  );
}

function CriterionRow({
  item,
  index,
  isEditing,
  onEdit,
  onCancel,
  onSave,
  onRemove,
}: {
  item: CriterionRecord;
  index: number;
  isEditing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (patch: Partial<CriterionRecord>) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState({
    title: item.title,
    body: item.body,
    status: item.status,
  });

  // Keep draft in sync if the item changes from outside while editing
  useEffect(() => {
    setDraft({ title: item.title, body: item.body, status: item.status });
  }, [item.title, item.body, item.status]);

  const numCircle =
    item.status === "DELIVERED"
      ? "bg-success-50 text-success-500"
      : item.status === "OPEN"
        ? "bg-caution-50 text-caution-700"
        : "bg-s100 text-ink-faint";

  if (isEditing) {
    return (
      <li className="rounded-lg border border-brand-200 bg-white p-3 ring-1 ring-brand-200">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-bold ${numCircle}`}
          >
            {index}
          </div>
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              className="w-full rounded-md border border-s200 bg-white px-2 py-1.5 text-[13px] font-semibold text-ink outline-none focus:border-brand-500"
            />
            <textarea
              value={draft.body}
              onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
              className="h-24 w-full resize-none rounded-md border border-s200 bg-white p-2 text-[12px] leading-relaxed text-ink-soft outline-none focus:border-brand-500"
              placeholder="Definition of done…"
            />
            <div className="flex items-center gap-2">
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, status: e.target.value as CriterionStatus }))
                }
                className="rounded-md border border-s200 bg-white px-2 py-1 text-[11.5px] text-ink outline-none focus:border-brand-500"
              >
                <option value="DELIVERED">Delivered</option>
                <option value="OPEN">Open</option>
                <option value="UNFILLED">Unfilled</option>
              </select>
              <Button
                size="sm"
                onClick={() =>
                  onSave({
                    title: draft.title.trim() || "Untitled",
                    body: draft.body,
                    status: draft.status,
                  })
                }
                className="text-[11.5px]"
              >
                Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onCancel}
                className="text-[11.5px]"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className="group/criterion flex items-start gap-3 rounded-lg border border-s100 bg-white p-3 hover:border-s200">
      <div
        className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-[11px] font-bold ${numCircle}`}
      >
        {index}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="text-[13px] font-semibold text-ink">{item.title}</div>
          <div className="flex flex-none items-center gap-1">
            <StatusBadge status={item.status} />
            <button
              type="button"
              onClick={onEdit}
              aria-label="Edit criterion"
              className="rounded p-1 text-ink-faint opacity-0 transition-all hover:bg-s100 hover:text-ink-soft group-hover/criterion:opacity-100"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label="Remove criterion"
              className="rounded p-1 text-ink-faint opacity-0 transition-all hover:bg-danger-50 hover:text-danger-500 group-hover/criterion:opacity-100"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="mt-0.5 text-[11px] text-ink-muted">Source: {item.source}</div>
        {item.body && (
          <div className="mt-2 rounded-md border border-s100 bg-s100/40 p-2.5 text-[12px] leading-relaxed text-ink-soft">
            {item.body}
          </div>
        )}
      </div>
    </li>
  );
}

function StatusBadge({ status }: { status: CriterionStatus }) {
  if (status === "DELIVERED") return <Badge variant="success" size="sm">Delivered</Badge>;
  if (status === "OPEN") return <Badge variant="caution" size="sm">Open</Badge>;
  return <Badge variant="cautionStrong" size="sm">Unfilled</Badge>;
}

function PreDeliveryChecklist({ deliveryDate }: { deliveryDate: string | null }) {
  const items = [
    { done: true, text: "All deliverables zipped & uploaded to shared drive" },
    { done: true, text: "Invoice issued and attached to handoff email" },
    { done: true, text: "Source files held back until payment clears (per §6.2)" },
    { done: true, text: "Read-receipt requested on delivery email" },
    { done: false, text: "Client confirmation of receipt logged" },
    { done: false, text: "Calendar reminder set for D+7 follow-up" },
  ];
  return (
    <Card className="bg-white p-5 ring-s200 shadow-soft">
      <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        Pre-delivery checklist
        {deliveryDate && (
          <span className="ml-2 normal-case tracking-normal text-ink-faint">
            · ran {formatDate(deliveryDate)}
          </span>
        )}
      </div>
      <ul className="space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-2.5 text-[12.5px]">
            <span
              className={`flex h-4 w-4 flex-none items-center justify-center rounded ${
                it.done ? "bg-success-500 text-white" : "border border-s300 bg-white"
              }`}
            >
              {it.done && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span className={it.done ? "text-ink" : "text-ink-muted"}>{it.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function KeyDatesAside({
  contractId,
  milestones,
  scopeBullets,
}: {
  contractId: string;
  milestones: Milestone[];
  scopeBullets: string[];
}) {
  return (
    <aside>
      <Card className="bg-white p-5 ring-s200 shadow-soft">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Key dates
        </div>
        <h4 className="font-display text-lg font-bold text-ink">Timeline landmarks</h4>

        <ul className="mt-3 space-y-2.5">
          {milestones.map((m, i) => {
            const path = `extraction.timeline.milestones.${i}.date`;
            return (
              <li
                key={m.id}
                className="flex items-baseline justify-between gap-2 border-b border-s100 pb-2.5 last:border-b-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <Badge
                    variant={m.type === "delivery" ? "success" : "brand"}
                    size="sm"
                    className="mr-1.5"
                  >
                    {abbrev(m.id)} · {m.type.toUpperCase()}
                  </Badge>
                  <span className="text-[12.5px] text-ink">{m.name}</span>
                </div>
                <div className="flex-none text-right">
                  <div className="text-[12px] font-semibold text-ink">
                    <EditableDate
                      contractId={contractId}
                      path={path}
                      value={m.date}
                      original={m.date}
                      label={m.name}
                    />
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-ink-faint">
                    {m.date_source ?? ""}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {scopeBullets.length > 0 && (
          <>
            <div className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
              Scope of work
            </div>
            <ul className="mt-2 space-y-1.5 text-[12px] text-ink-soft">
              {scopeBullets.map((b, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-ink-faint">•</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </aside>
  );
}

function abbrev(id: string): string {
  const m = id.match(/(\d+)$/);
  return m ? `M${m[1]}` : id.slice(0, 4);
}

function initialCriteria(contractId: string, deliverable: Deliverable): CriterionRecord[] {
  const stored = listCriteria(contractId, deliverable.id);
  if (stored) return stored;
  return defaultCriteria(deliverable);
}

function defaultCriteria(deliverable: Deliverable): CriterionRecord[] {
  if (deliverable.acceptance_criteria) {
    return [
      {
        id: "extracted-1",
        title:
          deliverable.acceptance_criteria.length > 100
            ? deliverable.acceptance_criteria.slice(0, 100) + "…"
            : deliverable.acceptance_criteria,
        source: "Extracted from contract",
        status: "DELIVERED",
        body: "Definition of done lifted from the contract text.",
      },
    ];
  }
  return [
    {
      id: "default-1",
      title: "Hi-fi mockups for Contract Details & Analysis page",
      source: "SOW §2.1 · Inferred from brief",
      status: "DELIVERED",
      body: "All sub-screens (overview, parties, clauses, analytics) at desktop + mobile breakpoints, in Figma with components linked to the design system.",
    },
    {
      id: "default-2",
      title: "Interactive prototype demonstrating key flows",
      source: "SOW §2.2 · Inferred",
      status: "DELIVERED",
      body: "Clickable Figma prototype covering 3 primary user flows, shared with view + comment access.",
    },
    {
      id: "default-3",
      title: "Design specs & production-ready assets",
      source: 'SOW §2.3 · No "production-ready" definition',
      status: "OPEN",
      body: '"Production-ready" is undefined. Recommend adding: "Provide written feedback within 5 business days. Silence past that = acceptance."',
    },
    {
      id: "default-4",
      title: "Number of revision rounds",
      source: "Not specified in contract",
      status: "UNFILLED",
      body: "Unlimited revisions implied. Industry standard is 2 included; further rounds billed. Recommend a 2-round cap in the next agreement.",
    },
  ];
}
