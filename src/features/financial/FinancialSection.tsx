import { useEffect, useState } from "react";
import { Eye, EyeOff, ChevronRight, AlertTriangle, Check } from "lucide-react";
import { toast } from "sonner";
import type { Contract, Financial, PaymentScheduleEntry } from "@/types/contract";
import { formatMoney, maskAccountNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  markPaid,
  markUnpaid,
  listPaidIds,
  subscribe,
} from "@/lib/api/payments";
import { logActivity } from "@/lib/api/activity";
import { toastWithUndo } from "@/lib/toast-undo";
import { EditableDate } from "@/components/ui/editable-date";

interface FinancialSectionProps {
  contract: Contract;
}

export function FinancialSection({ contract }: FinancialSectionProps) {
  const financial = contract.extraction.financial;
  const total = formatMoney(financial.total_value, financial.currency);

  // Subscribe to payment-state changes so the "received to date" updates
  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribe(update);
  }, [contract.contract_id]);

  const paidAmount = financial.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );
  const received = formatMoney(paidAmount, financial.currency);

  return (
    <section className="space-y-4">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Money
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Financial terms
        </h3>
      </header>

      <Card className="bg-white p-4 ring-s200 shadow-soft">
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Term label="Engagement value" value={total} />
          <Term label="Received to date" value={received} muted={paidAmount === 0} />
          <Term label="Currency" value={financial.currency} />
          <Term
            label="Method"
            value={titlecase(financial.payment_method.replace(/_/g, " "))}
          />
        </dl>
      </Card>

      {financial.payment_schedule.length > 0 && (
        <PaymentSchedule
          contractId={contract.contract_id}
          entries={financial.payment_schedule}
          financial={financial}
          paidIds={paidIds}
        />
      )}

      {financial.payment_details && <PaymentDetails details={financial.payment_details} />}
    </section>
  );
}

function PaymentSchedule({
  contractId,
  entries,
  financial,
  paidIds,
}: {
  contractId: string;
  entries: PaymentScheduleEntry[];
  financial: Financial;
  paidIds: Set<string>;
}) {
  const totalScheduled = entries.reduce((acc, e) => acc + (e.amount_numeric ?? 0), 0);
  const incompleteCount = entries.filter((e) => e.flags.includes("INCOMPLETE_TERM")).length;
  const paidCount = entries.filter((e) => paidIds.has(e.id)).length;

  // Multi-select state — only the unpaid entries are eligible for "Mark all paid"
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggleSelect(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function toggleSelectAll() {
    const eligible = entries.filter((e) => !paidIds.has(e.id)).map((e) => e.id);
    if (eligible.every((id) => selected.has(id))) {
      // All selected → clear
      setSelected(new Set());
    } else {
      setSelected(new Set(eligible));
    }
  }

  function bulkMarkPaid() {
    const ids = [...selected];
    const total = entries
      .filter((e) => selected.has(e.id))
      .reduce((acc, e) => acc + e.amount_numeric, 0);
    ids.forEach((id) => markPaid(contractId, id));
    setSelected(new Set());
    logActivity({
      contractId,
      kind: "payment.paid",
      message: `${ids.length} payments marked paid`,
      detail: `${formatMoney(total, financial.currency)} total`,
    });
    toastWithUndo({
      message: `${ids.length} payments marked paid`,
      description: `${formatMoney(total, financial.currency)} total`,
      undo: () => {
        ids.forEach((id) => markUnpaid(contractId, id));
        logActivity({
          contractId,
          kind: "payment.unpaid",
          message: `Undo: re-marked ${ids.length} payments unpaid`,
        });
      },
    });
  }

  function clearSelection(e: React.MouseEvent) {
    e.stopPropagation();
    setSelected(new Set());
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Payment schedule
        </div>
        <div className="text-[11px] text-ink-muted">
          {entries.length} payment{entries.length === 1 ? "" : "s"} ·{" "}
          {formatMoney(totalScheduled, financial.currency)} scheduled
          {paidCount > 0 && (
            <>
              {" · "}
              <span className="font-semibold text-success-500">{paidCount} paid</span>
            </>
          )}
          {incompleteCount > 0 && (
            <>
              {" · "}
              <span className="font-semibold text-caution-700">
                {incompleteCount} incomplete
              </span>
            </>
          )}
        </div>
      </div>

      <PaymentProgressBar entries={entries} financial={financial} paidIds={paidIds} />

      {/* Sticky bulk-action bar — only when at least one row is selected */}
      {selected.size > 0 && (
        <div className="sticky top-14 z-20 mb-2 flex items-center gap-3 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 shadow-sm">
          <span className="text-[12px] font-semibold text-brand-700">
            {selected.size} selected
          </span>
          <Button size="sm" onClick={bulkMarkPaid} className="text-[11.5px]">
            Mark all paid
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={clearSelection}
            className="ml-auto text-[11.5px]"
          >
            Clear
          </Button>
        </div>
      )}

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        {/* Select-all header — appears when there are unpaid entries */}
        {entries.some((e) => !paidIds.has(e.id)) && (
          <div className="flex items-center gap-2 border-b border-s100 bg-s100/40 px-4 py-2">
            <input
              type="checkbox"
              aria-label="Select all unpaid"
              className="h-3.5 w-3.5 rounded border-s300 text-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"
              checked={
                entries.filter((e) => !paidIds.has(e.id)).length > 0 &&
                entries.filter((e) => !paidIds.has(e.id)).every((e) => selected.has(e.id))
              }
              onChange={toggleSelectAll}
            />
            <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
              Select all unpaid
            </span>
          </div>
        )}
        <ol>
          {entries.map((entry, i) => (
            <PaymentRow
              key={entry.id}
              contractId={contractId}
              entry={entry}
              index={i + 1}
              financial={financial}
              isLast={i === entries.length - 1}
              paid={paidIds.has(entry.id)}
              selected={selected.has(entry.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </ol>
      </Card>
    </div>
  );
}

function PaymentRow({
  contractId,
  entry,
  index,
  financial,
  isLast,
  paid,
  selected = false,
  onToggleSelect,
}: {
  contractId: string;
  entry: PaymentScheduleEntry;
  index: number;
  financial: Financial;
  isLast: boolean;
  paid: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string, e: React.MouseEvent) => void;
}) {
  const incomplete = entry.flags.includes("INCOMPLETE_TERM");
  const due = entry.due_date ?? "Undefined";

  function togglePaid(e: React.MouseEvent) {
    e.stopPropagation();
    if (paid) {
      markUnpaid(contractId, entry.id);
      logActivity({
        contractId,
        kind: "payment.unpaid",
        message: `${entry.amount} marked unpaid`,
        detail: financial.invoice_reference ? `Invoice #${financial.invoice_reference}` : undefined,
      });
      toastWithUndo({
        message: `Marked ${entry.amount} unpaid`,
        undo: () => {
          markPaid(contractId, entry.id);
          logActivity({
            contractId,
            kind: "payment.paid",
            message: `Undo: re-marked ${entry.amount} as paid`,
          });
        },
      });
    } else {
      markPaid(contractId, entry.id);
      logActivity({
        contractId,
        kind: "payment.paid",
        message: `${entry.amount} marked as paid`,
        detail: financial.invoice_reference ? `Invoice #${financial.invoice_reference}` : undefined,
      });
      toastWithUndo({
        message: `${entry.amount} marked as paid`,
        description: financial.invoice_reference ? `Invoice #${financial.invoice_reference}` : undefined,
        undo: () => {
          markUnpaid(contractId, entry.id);
          logActivity({
            contractId,
            kind: "payment.unpaid",
            message: `Undo: re-marked ${entry.amount} as unpaid`,
          });
        },
      });
    }
  }

  function sendReminder() {
    logActivity({
      contractId,
      kind: "payment.reminder.sent",
      message: `Reminder sent for ${entry.amount}`,
      detail: financial.invoice_reference
        ? `Invoice #${financial.invoice_reference}`
        : undefined,
    });
    toast.success(`Reminder for ${entry.amount} sent`, {
      description: financial.invoice_reference
        ? `Invoice #${financial.invoice_reference} · would route through Gmail/Slack when connected`
        : "Would route through your connected email integration",
    });
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className={`cursor-pointer ${selected ? "bg-brand-50/60" : ""}`}>
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            {!paid && onToggleSelect ? (
              <span
                role="checkbox"
                aria-checked={selected}
                tabIndex={-1}
                onClick={(e) => onToggleSelect(entry.id, e)}
                className="flex h-3.5 w-3.5 flex-none items-center justify-center rounded border border-s300 transition-colors hover:border-brand-500"
              >
                {selected && (
                  <span
                    className="h-2 w-2 rounded-sm bg-brand-500 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in-0 motion-safe:duration-200"
                    aria-hidden="true"
                  />
                )}
              </span>
            ) : (
              <span className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
            )}
            <span
              className={`h-7 w-1 flex-none rounded-full ${
                paid
                  ? "bg-success-500"
                  : incomplete
                    ? "bg-caution-400"
                    : "bg-success-400"
              }`}
            />
            <span
              className={`flex h-6 w-6 flex-none items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                paid ? "bg-success-50 text-success-500" : "bg-s100 text-ink-soft"
              }`}
            >
              {paid ? <Check className="h-3 w-3" strokeWidth={3} /> : index}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className={`text-[13px] font-semibold ${paid ? "text-ink-muted line-through" : "text-ink"}`}>
                  {entry.amount}
                </span>
                <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
                  {entry.percentage}
                </span>
              </div>
              <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                {entry.trigger} · {due}
              </div>
            </div>
            {paid ? (
              <Badge variant="success" size="sm">Paid</Badge>
            ) : incomplete ? (
              <Badge variant="caution" size="sm" className="gap-1">
                <AlertTriangle className="h-3 w-3" /> Incomplete
              </Badge>
            ) : null}
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant={paid ? "success" : "neutral"} size="sm">
              Payment {index}
            </Badge>
            {paid && <Badge variant="success" size="sm">Paid</Badge>}
            {incomplete && !paid && (
              <Badge variant="caution" size="sm" className="gap-1">
                <AlertTriangle className="h-3 w-3" /> Incomplete term
              </Badge>
            )}
          </div>
          <SheetTitle className="font-display text-xl text-left">
            {entry.amount} · {entry.percentage}
          </SheetTitle>
          <SheetDescription className="text-left">
            Trigger: {entry.trigger}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <div>
            <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              Due date
            </dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-ink">
              {entry.due_date ? (
                <EditableDate
                  contractId={contractId}
                  path={`extraction.financial.payment_schedule.${index - 1}.due_date`}
                  value={entry.due_date}
                  original={entry.due_date}
                  label={`Due date · Payment ${index}`}
                />
              ) : (
                <span className="text-danger-500">Undefined in contract</span>
              )}
            </dd>
          </div>
          <DetailLine
            label="Invoice reference"
            value={financial.invoice_reference ? `#${financial.invoice_reference}` : "—"}
          />
          <DetailLine label="Payment type" value={titlecase(entry.type.replace(/_/g, " "))} />
          {entry.linked_deliverables.length > 0 && (
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                Linked deliverables
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {entry.linked_deliverables.map((d) => (
                  <code
                    key={d}
                    className="rounded bg-s100 px-1.5 py-0.5 font-mono text-[11.5px] text-ink"
                  >
                    {d}
                  </code>
                ))}
              </dd>
            </div>
          )}

          {entry.source_excerpt && (
            <div className="rounded-md border border-s100 bg-s100/60 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                Source excerpt
              </div>
              <p className="mt-1 text-[12px] italic leading-relaxed text-ink-soft">
                "{entry.source_excerpt}"
              </p>
            </div>
          )}

          {incomplete && financial.payment_terms_note && (
            <div className="rounded-md border border-caution-100 bg-caution-50 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-caution-700">
                <AlertTriangle className="h-3 w-3" /> Payment term placeholder
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {financial.payment_terms_note}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t border-s100 pt-4">
          <Button size="sm" className="text-[12px]" onClick={togglePaid}>
            {paid ? "Mark unpaid" : "Mark paid"}
          </Button>
          {!paid && (
            <Button size="sm" variant="outline" className="text-[12px]" onClick={sendReminder}>
              Send reminder
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PaymentProgressBar({
  entries,
  financial,
  paidIds,
}: {
  entries: PaymentScheduleEntry[];
  financial: Financial;
  paidIds: Set<string>;
}) {
  const totalContract = financial.total_value ?? 0;
  if (totalContract === 0) return null;

  const totalScheduled = entries.reduce((acc, e) => acc + (e.amount_numeric ?? 0), 0);
  const paid = entries.reduce((acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0), 0);
  const outstanding = Math.max(0, totalScheduled - paid);
  const gap = Math.max(0, totalContract - totalScheduled);

  const paidPct = (paid / totalContract) * 100;
  const outstandingPct = (outstanding / totalContract) * 100;
  const gapPct = (gap / totalContract) * 100;

  return (
    <div className="mb-3">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-s100">
        <div className="bg-success-500 transition-all" style={{ width: `${paidPct}%` }} />
        <div className="bg-caution-500 transition-all" style={{ width: `${outstandingPct}%` }} />
        <div className="bg-s200 transition-all" style={{ width: `${gapPct}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-ink-muted">
        <LegendDot color="bg-success-500" label={`Paid ${formatMoney(paid, financial.currency)}`} />
        <LegendDot
          color="bg-caution-500"
          label={`Outstanding ${formatMoney(outstanding, financial.currency)}`}
        />
        {gap > 0 && (
          <LegendDot
            color="bg-s200"
            label={`Unscheduled ${formatMoney(gap, financial.currency)}`}
          />
        )}
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}

function PaymentDetails({ details }: { details: Record<string, string | null> }) {
  const [visible, setVisible] = useState(false);
  const acct = details.account_number;
  const display = visible ? acct : maskAccountNumber(acct);

  function copyAccount() {
    if (!acct) return;
    void navigator.clipboard.writeText(acct).then(() => {
      toast.success("Account number copied", { duration: 2000 });
    });
  }

  return (
    <Card className="bg-white p-4 ring-s200 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            Payment details
          </div>
          <div className="mt-0.5 text-[13px] text-ink-soft">
            <span className="font-semibold text-ink">
              {details.account_name ?? "—"}
            </span>{" "}
            · {details.bank_name ?? "—"}
          </div>
          <div className="mt-1 font-mono text-[12.5px] tracking-wider text-ink">
            {display ?? "—"}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVisible((v) => !v)}
            className="gap-1.5"
          >
            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {visible ? "Hide" : "Reveal"}
          </Button>
          {visible && acct && (
            <Button variant="outline" size="sm" onClick={copyAccount}>
              Copy
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function Term({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        {label}
      </dt>
      <dd
        className={`mt-1 text-[15px] font-semibold ${
          muted ? "text-ink-muted" : "text-ink"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {label}
      </dt>
      <dd className="mt-0.5 text-[13px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

function titlecase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}
