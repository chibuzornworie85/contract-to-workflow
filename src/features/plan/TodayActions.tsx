import { useState } from "react";
import type { Contract, Milestone, Risk } from "@/types/contract";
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

type Filter = "all" | "overdue" | "today" | "upcoming";

interface TodayActionsProps {
  contract: Contract;
  today?: Date;
}

interface ActionItem {
  kind: "payment" | "escalation" | "watch" | "milestone";
  title: string;
  sub: string;
  date: Date;
  callout?: string;
  primaryAction?: string;
  secondaryAction?: string;
}

interface Bucket {
  id: "overdue" | "today" | "upcoming";
  label: string;
  items: ActionItem[];
}

export function TodayActions({ contract, today = new Date() }: TodayActionsProps) {
  const items = buildItems(contract, today);
  const allBuckets: Bucket[] = [
    { id: "overdue", label: "Overdue", items: items.filter((i) => bucketOf(i.date, today) === "overdue") },
    { id: "today", label: `Today · ${formatDate(today.toISOString().slice(0, 10))}`, items: items.filter((i) => bucketOf(i.date, today) === "today") },
    { id: "upcoming", label: "Upcoming", items: items.filter((i) => bucketOf(i.date, today) === "upcoming") },
  ];

  const [filter, setFilter] = useState<Filter>("all");
  const visibleBuckets =
    filter === "all" ? allBuckets : allBuckets.filter((b) => b.id === filter);
  const visibleCount = visibleBuckets.reduce((acc, b) => acc + b.items.length, 0);

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Action plan
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          What's on your plate
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          Tap any row for the full context and actions.
        </p>
      </header>

      {/* Bucket summary chips · double as filters. Counts are derived from the
          full set so users can see what they're filtering toward. */}
      <div className="flex flex-wrap items-center gap-1.5">
        <BucketChip
          tone="all"
          active={filter === "all"}
          onClick={() => setFilter("all")}
          label="All"
          count={items.length}
        />
        {allBuckets.map((b) => (
          <BucketChip
            key={b.id}
            tone={b.id}
            active={filter === b.id}
            onClick={() => setFilter(b.id === filter ? "all" : b.id)}
            label={b.id === "today" ? "Today" : b.id === "overdue" ? "Overdue" : "Upcoming"}
            count={b.items.length}
          />
        ))}
      </div>

      <Card
        // Re-key on filter so the inner content remounts and the fade-in
        // animation replays — gives the chip-press a confirming transition.
        key={filter}
        className="overflow-hidden bg-white p-0 ring-s200 shadow-soft motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200"
      >
        {visibleBuckets.map((b, bi) =>
          b.items.length === 0 ? null : (
            <div key={b.id} className={bi > 0 ? "border-t border-s100" : ""}>
              <BucketHeader bucket={b} />
              <ul>
                {b.items.map((item, i) => (
                  <ActionRow key={i} item={item} bucketId={b.id} isLast={i === b.items.length - 1} />
                ))}
              </ul>
            </div>
          ),
        )}
        {visibleCount === 0 && (
          <div className="p-6 text-center text-[13px] text-ink-muted">
            {filter === "all"
              ? "Nothing scheduled in the next 14 days. Full payment ladder is below."
              : `Nothing in this bucket. Try All or another filter.`}
          </div>
        )}
      </Card>
    </section>
  );
}

function BucketChip({
  tone,
  active,
  onClick,
  label,
  count,
}: {
  tone: "all" | Bucket["id"];
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  const palette =
    tone === "overdue"
      ? "border-danger-100 text-danger-500 hover:bg-danger-50"
      : tone === "today"
        ? "border-caution-100 text-caution-700 hover:bg-caution-50"
        : tone === "upcoming"
          ? "border-s200 text-ink-soft hover:bg-s100"
          : "border-s200 text-ink-soft hover:bg-s100";
  const activePalette =
    tone === "overdue"
      ? "border-danger-200 bg-danger-50 text-danger-500"
      : tone === "today"
        ? "border-caution-100 bg-caution-50 text-caution-700"
        : tone === "upcoming"
          ? "border-s300 bg-s100 text-ink"
          : "border-brand-100 bg-brand-50 text-brand-700";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${active ? activePalette : `border-transparent bg-transparent ${palette}`}`}
    >
      <span>{label}</span>
      <span className={`rounded-full px-1.5 py-px text-[10px] font-bold ${active ? "bg-white/60" : "bg-s100"}`}>
        {count}
      </span>
    </button>
  );
}

function BucketHeader({ bucket }: { bucket: Bucket }) {
  const dotClass =
    bucket.id === "overdue"
      ? "bg-danger-500"
      : bucket.id === "today"
        ? "bg-caution-500"
        : "bg-ink-faint";
  const labelClass =
    bucket.id === "overdue"
      ? "text-danger-500"
      : bucket.id === "today"
        ? "text-caution-700"
        : "text-ink-muted";
  return (
    <div className="flex items-center gap-2 bg-s100/40 px-4 py-2">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      <span className={`text-[10px] font-bold uppercase tracking-[0.18em] ${labelClass}`}>
        {bucket.label}
      </span>
      <span className="text-[10px] text-ink-faint">
        · {bucket.items.length} item{bucket.items.length === 1 ? "" : "s"}
      </span>
    </div>
  );
}

function ActionRow({
  item,
  bucketId,
  isLast,
}: {
  item: ActionItem;
  bucketId: Bucket["id"];
  isLast: boolean;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className="cursor-pointer">
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            <span className={`h-7 w-1 flex-none rounded-full ${stripeColor(item.kind)}`} />
            <KindIndicator kind={item.kind} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">{item.title}</div>
              <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                {item.sub}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2">
            <KindBadge kind={item.kind} />
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {item.title}
          </SheetTitle>
          <SheetDescription className="text-left">{item.sub}</SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <DetailRow label="Bucket" value={titlecase(bucketId)} />
          <DetailRow label="Due" value={formatDate(item.date.toISOString().slice(0, 10))} />
          {item.callout && (
            <div className="rounded-md border border-caution-100 bg-caution-50 p-3 text-[12.5px] leading-relaxed text-ink-soft">
              {item.callout}
            </div>
          )}
        </div>

        {(item.primaryAction || item.secondaryAction) && (
          <div className="mt-6 flex flex-wrap gap-2 border-t border-s100 pt-4">
            {item.primaryAction && (
              <Button
                size="sm"
                className="text-[12px]"
                onClick={() => toast.success(`${item.primaryAction}`, { description: item.title })}
              >
                {item.primaryAction}
              </Button>
            )}
            {item.secondaryAction && (
              <Button
                size="sm"
                variant="outline"
                className="text-[12px]"
                onClick={() => {
                  if (item.secondaryAction === "Mark paid") {
                    toast.success("Marked as paid");
                  } else if (item.secondaryAction?.startsWith("Preview")) {
                    toast.info("Email preview coming up", {
                      description: "Would open the draft for review.",
                    });
                  } else {
                    toast.info(item.secondaryAction ?? "");
                  }
                }}
              >
                {item.secondaryAction}
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {label}
      </dt>
      <dd className="mt-0.5 text-[13px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

function KindIndicator({ kind }: { kind: ActionItem["kind"] }) {
  const colors: Record<ActionItem["kind"], string> = {
    payment: "bg-caution-50 text-caution-700",
    escalation: "bg-danger-50 text-danger-500",
    watch: "bg-brand-50 text-brand-700",
    milestone: "bg-s100 text-ink-soft",
  };
  return (
    <span
      className={`inline-flex h-5 flex-none items-center rounded-full px-2 text-[9.5px] font-bold uppercase tracking-wider ${colors[kind]}`}
    >
      {kind === "milestone" ? "Mark" : kind.slice(0, 4)}
    </span>
  );
}

function KindBadge({ kind }: { kind: ActionItem["kind"] }) {
  const variant =
    kind === "payment"
      ? "caution"
      : kind === "escalation"
        ? "danger"
        : kind === "watch"
          ? "brand"
          : "neutral";
  return (
    <Badge variant={variant} size="sm">
      {kind === "milestone" ? "Milestone" : titlecase(kind)}
    </Badge>
  );
}

function stripeColor(kind: ActionItem["kind"]): string {
  return kind === "payment"
    ? "bg-caution-400"
    : kind === "escalation"
      ? "bg-danger-400"
      : kind === "watch"
        ? "bg-brand-400"
        : "bg-ink";
}

/* ── helpers ──────────────────────────────────────────────────── */

function bucketOf(date: Date, today: Date): "overdue" | "today" | "upcoming" {
  const days = Math.round(
    (date.getTime() - startOfDay(today).getTime()) / 86_400_000,
  );
  if (days < 0) return "overdue";
  if (days <= 1) return "today";
  return "upcoming";
}

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

function titlecase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function buildItems(contract: Contract, today: Date): ActionItem[] {
  const out: ActionItem[] = [];
  const financial = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { milestones: Milestone[] }
    | undefined;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
  const anchor = delivery ? new Date(delivery.date) : today;

  // 1. Outstanding payment as overdue if past delivery + a reasonable grace window (7d)
  const outstanding = financial.total_value;
  const inv = financial.invoice_reference;
  if (outstanding && delivery) {
    const dueBy = addDays(new Date(delivery.date), 7);
    if (dueBy < startOfDay(today)) {
      const dPlus = Math.round(
        (today.getTime() - new Date(delivery.date).getTime()) / 86_400_000,
      );
      out.push({
        kind: "payment",
        title: `${formatMoney(outstanding, financial.currency)}${inv ? ` — Invoice #${inv}` : ""}`,
        sub: `D+${dPlus} · waiting on client`,
        date: dueBy,
        callout:
          financial.payment_terms_note ??
          "Payment terms not explicitly defined — escalate per the ladder.",
        primaryAction: "Send reminder now",
        secondaryAction: "Mark paid",
      });
    }
  }

  const ladder: { offsetDays: number; label: string; what: string }[] = [
    { offsetDays: 0, label: "D+0", what: "Invoice issued. Source files held pending payment." },
    { offsetDays: 7, label: "D+7", what: "Warm reminder — friendly, factual." },
    { offsetDays: 14, label: "D+14", what: "Formal notice. Cite UK Late Payment Act if applicable." },
    { offsetDays: 21, label: "D+21", what: "Final demand. Reference dispute clause." },
    { offsetDays: 30, label: "D+30", what: "Notice of dispute → invoke contractual resolution." },
  ];
  for (const step of ladder) {
    const stepDate = addDays(anchor, step.offsetDays);
    const bucket = bucketOf(stepDate, today);
    if (bucket === "overdue") continue;
    out.push({
      kind: "escalation",
      title: step.what,
      sub: `${step.label} · ${formatDate(stepDate.toISOString().slice(0, 10))}`,
      date: stepDate,
      primaryAction: bucket === "today" ? "Send" : undefined,
      secondaryAction: "Preview email",
    });
  }

  const watchRisks: Risk[] =
    (contract.analysis?.risks?.risks ?? [])
      .filter((r) => r.severity === "CRITICAL" || r.severity === "HIGH")
      .slice(0, 1) || [];
  for (const r of watchRisks) {
    out.push({
      kind: "watch",
      title: r.title,
      sub: `Watch · ${r.severity}`,
      date: today,
      callout: r.potential_impact ?? r.description,
    });
  }

  return out;
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}
