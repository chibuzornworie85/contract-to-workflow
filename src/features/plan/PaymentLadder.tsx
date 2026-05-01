import type { Financial, Milestone } from "@/types/contract";
import { formatDate, formatMoney } from "@/lib/format";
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
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { logActivity } from "@/lib/api/activity";

interface PaymentLadderProps {
  financial: Financial;
  milestones: Milestone[];
  today?: Date;
}

interface LadderStep {
  offsetDays: number;
  label: string;
  what: string;
  /** Email body template — interpolates {amount}, {inv}, {dPlus} */
  message: string;
  primary: string;
}

const DEFAULT_LADDER: LadderStep[] = [
  {
    offsetDays: 0,
    label: "D+0",
    what: "Invoice issued. Source files held pending payment.",
    message:
      "Hi — final assets are attached. Invoice {inv} for {amount} is also enclosed. Source files will be released on receipt of payment per §6.2.",
    primary: "Send delivery email",
  },
  {
    offsetDays: 7,
    label: "D+7",
    what: "Warm reminder — friendly, factual, no accusation.",
    message:
      "Hi — quick follow-up on Invoice {inv} for {amount} (sent {dPlus} days ago). Let me know if anything's needed from my end to process it. Happy to chat.",
    primary: "Send warm reminder",
  },
  {
    offsetDays: 14,
    label: "D+14",
    what: "Formal notice. Cite UK Late Payment Act if applicable — 8% above base rate.",
    message:
      "Hi — Invoice {inv} for {amount} is now {dPlus} days past submission. Under the Late Payment of Commercial Debts Act 1998, statutory interest of 8% above the Bank of England base rate is now accruing. Please arrange payment at your earliest convenience.",
    primary: "Send formal notice",
  },
  {
    offsetDays: 21,
    label: "D+21",
    what: "Final demand. Reference dispute clause. Offer good-faith call.",
    message:
      "This is a final notice regarding the outstanding {amount} (Invoice {inv}, {dPlus} days overdue). If payment is not received within 7 days, I will engage the dispute resolution process outlined in Section 10 of our Agreement. I'd prefer to resolve this amicably — a quick call works.",
    primary: "Send final demand",
  },
  {
    offsetDays: 30,
    label: "D+30",
    what: "Notice of dispute → invoke contractual dispute resolution.",
    message:
      "Pursuant to Section 10 of the Master Services Agreement, I am providing formal notice of dispute regarding non-payment of Invoice {inv} ({amount}, {dPlus} days overdue).",
    primary: "Issue notice of dispute",
  },
];

export function PaymentLadder({
  financial,
  milestones,
  today = new Date(),
}: PaymentLadderProps) {
  const delivery = milestones.find((m) => m.type === "delivery");
  const anchor = delivery ? new Date(delivery.date) : today;
  const dayCount = Math.max(0, Math.round((today.getTime() - anchor.getTime()) / 86_400_000));
  const totalDue = formatMoney(financial.total_value, financial.currency);
  const inv = financial.invoice_reference;

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Plan
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Payment escalation ladder
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          Standard escalation steps anchored to the delivery date{" "}
          <b>{delivery ? formatDate(delivery.date) : "—"}</b>. Today is{" "}
          <b>D+{dayCount}</b> · {totalDue}{" "}
          {inv && <span>outstanding on Invoice #{inv}</span>}. Tap a step to
          preview the message.
        </p>
      </header>

      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {DEFAULT_LADDER.map((step, i) => {
            const status =
              step.offsetDays < dayCount
                ? "past"
                : step.offsetDays === dayCount
                  ? "now"
                  : "future";
            const dueDate = new Date(anchor);
            dueDate.setDate(dueDate.getDate() + step.offsetDays);
            return (
              <LadderRow
                key={i}
                step={step}
                status={status}
                dueDate={dueDate}
                amount={totalDue}
                invoice={inv}
                dPlus={dayCount}
                isLast={i === DEFAULT_LADDER.length - 1}
              />
            );
          })}
        </ol>
      </Card>
    </section>
  );
}

function LadderRow({
  step,
  status,
  dueDate,
  amount,
  invoice,
  dPlus,
  isLast,
}: {
  step: LadderStep;
  status: "past" | "now" | "future";
  dueDate: Date;
  amount: string;
  invoice: string | null;
  dPlus: number;
  isLast: boolean;
}) {
  const interpolated = step.message
    .replace(/\{amount\}/g, amount)
    .replace(/\{inv\}/g, invoice ? `#${invoice}` : "")
    .replace(/\{dPlus\}/g, String(dPlus));

  return (
    <Sheet>
      <SheetTrigger asChild>
        <li
          className={`cursor-pointer ${
            status === "now" ? "bg-caution-50/70" : ""
          }`}
        >
          <button
            type="button"
            className={`flex w-full items-start gap-4 px-5 py-3.5 text-left transition-colors hover:bg-s100/60 ${
              !isLast ? "border-b border-s100" : ""
            }`}
          >
            <div className="w-20 flex-none">
              <div
                className={`text-[12px] font-bold ${
                  status === "now"
                    ? "text-caution-700"
                    : status === "past"
                      ? "text-ink-faint"
                      : "text-ink"
                }`}
              >
                {step.label}
              </div>
              <div className="text-[10.5px] text-ink-muted">
                {formatDate(dueDate.toISOString().slice(0, 10))}
              </div>
            </div>
            <div className="flex-1 text-[13px] leading-relaxed text-ink-soft">
              {step.what}
            </div>
            <StatusBadge status={status} />
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="brand" size="sm">{step.label}</Badge>
            <StatusBadge status={status} />
          </div>
          <SheetTitle className="font-display text-xl text-left">
            {step.primary}
          </SheetTitle>
          <SheetDescription className="text-left">
            Anchored on {formatDate(dueDate.toISOString().slice(0, 10))} ·{" "}
            {step.what}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 rounded-lg border border-s200 bg-s100/40 p-4">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
            Message preview
          </div>
          <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink">
            {interpolated}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-s100 pt-4">
          <Button
            size="sm"
            className="text-[12px]"
            onClick={() => {
              logActivity({
                contractId: null,
                kind: "payment.reminder.sent",
                message: `${step.primary} sent`,
                detail: invoice ? `Invoice #${invoice} · ${amount}` : amount,
              });
              toast.success(`${step.primary} sent`, {
                description: invoice
                  ? `Invoice #${invoice} · would route via Gmail/Slack when connected.`
                  : "Would route via your connected email integration.",
              });
            }}
          >
            {step.primary}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-[12px]"
            onClick={() => {
              void navigator.clipboard.writeText(interpolated).then(
                () => toast.success("Message copied", { duration: 1800 }),
                () => toast.error("Couldn't copy"),
              );
            }}
          >
            Copy message
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function StatusBadge({ status }: { status: "past" | "now" | "future" }) {
  if (status === "past") return <Badge variant="success" size="sm">Done</Badge>;
  if (status === "now") return <Badge variant="cautionStrong" size="sm">Now</Badge>;
  return <Badge variant="neutral" size="sm">Ahead</Badge>;
}
