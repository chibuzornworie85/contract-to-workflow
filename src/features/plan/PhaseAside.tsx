import { useEffect, useState } from "react";
import type { Contract, Milestone, Risk } from "@/types/contract";
import { formatDate, formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EditableDate } from "@/components/ui/editable-date";
import { listPaidIds, subscribe as subscribePayments } from "@/lib/api/payments";
import {
  deriveEngagementPhase,
  type EngagementPhase,
} from "@/lib/status";

interface PhaseAsideProps {
  contract: Contract;
  today?: Date;
}

/**
 * Right-rail context card on the Now tab. Adapts per engagement phase:
 *  - pre-signing → "Pre-signing review" with open-terms framing
 *  - in-progress → "Engagement in progress" with time + cash position
 *  - post-delivery → "Post-delivery close-out" with D+N + exposure
 *  - closed → "Closed" with paid-in-full celebration
 *
 * The header, progress bar, primary stats, and "watch for" list all change
 * per phase so the card never feels like it's describing the wrong moment.
 */
export function PhaseAside({ contract, today = new Date() }: PhaseAsideProps) {
  const financial = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[]; start_date?: string }
    | undefined;

  // Live-sync paid amount so the card responds when the user marks payments
  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribePayments(update);
  }, [contract.contract_id]);

  const paidAmount = financial.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );

  // Resolve key milestones
  const deliveryIndex =
    timeline?.milestones?.findIndex((m) => m.type === "delivery") ?? -1;
  const delivery =
    deliveryIndex >= 0 ? timeline?.milestones?.[deliveryIndex] : undefined;
  const deliveryPath =
    deliveryIndex >= 0
      ? `extraction.timeline.milestones.${deliveryIndex}.date`
      : null;

  const phase = deriveEngagementPhase({
    totalValue: financial.total_value,
    paidAmount,
    deliveryDate: delivery?.date ?? null,
    startDate: timeline?.start_date ?? null,
    today,
  });

  // Surface high-severity risks as "Watch for" — same across phases but copy
  // varies depending on whether work is still ahead.
  const watchRisks: Risk[] = (contract.analysis?.risks?.risks ?? [])
    .filter((r) => r.severity === "CRITICAL" || r.severity === "HIGH")
    .slice(0, 3);

  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <Card className="bg-white p-5 ring-s200 shadow-soft">
        {phase === "pre-signing" && (
          <PreSigningPanel contract={contract} paidAmount={paidAmount} />
        )}
        {phase === "in-progress" && (
          <InProgressPanel
            contract={contract}
            paidAmount={paidAmount}
            today={today}
          />
        )}
        {phase === "post-delivery" && (
          <PostDeliveryPanel
            contract={contract}
            paidAmount={paidAmount}
            today={today}
            delivery={delivery}
            deliveryPath={deliveryPath}
          />
        )}
        {phase === "closed" && (
          <ClosedPanel contract={contract} paidAmount={paidAmount} />
        )}

        {watchRisks.length > 0 && phase !== "closed" && (
          <>
            <div className="my-4 h-px bg-s100" />
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
              {phase === "pre-signing" ? "Open issues" : "Watch for"}
            </div>
            <ul className="mt-2 space-y-2">
              {watchRisks.map((r, i) => (
                <li
                  key={i}
                  className="flex gap-2 text-[12px] leading-snug text-ink-soft"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-caution-500" />
                  <span>
                    <Badge variant="caution" size="sm" className="mr-1.5">
                      {r.severity}
                    </Badge>
                    {r.title}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </aside>
  );
}

/* ── per-phase panels ─────────────────────────────────────────── */

function PreSigningPanel({
  contract,
  paidAmount: _paidAmount,
}: {
  contract: Contract;
  paidAmount: number;
}) {
  void _paidAmount;
  const fin = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { start_date?: string }
    | undefined;
  const startDate = timeline?.start_date;
  const daysToStart = startDate
    ? Math.max(
        0,
        Math.round(
          (new Date(startDate).getTime() - new Date().getTime()) / 86_400_000,
        ),
      )
    : null;
  const flagsCount = contract.intelligence?.critical_flags?.length ?? 0;
  return (
    <PhaseHeader
      eyebrow="Pre-signing review"
      headline="Contract not yet signed"
      meta={startDate ? `Starts ${formatDate(startDate)}` : "Start date pending"}
      progress={null}
      progressNote="Lock open terms before kickoff."
    >
      <Stat label="Engagement value" value={formatMoney(fin.total_value, fin.currency)} />
      {flagsCount > 0 && (
        <Stat
          label="Critical flags"
          value={`${flagsCount} to resolve`}
          valueClass="text-danger-500"
          sub="See the flag banner above for details."
        />
      )}
      {daysToStart != null && (
        <Stat
          label="Days to kickoff"
          value={daysToStart === 0 ? "Today" : `T-${daysToStart}`}
          sub={startDate ? `Kickoff ${formatDate(startDate)}` : undefined}
        />
      )}
    </PhaseHeader>
  );
}

function InProgressPanel({
  contract,
  paidAmount,
  today,
}: {
  contract: Contract;
  paidAmount: number;
  today: Date;
}) {
  const fin = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[]; start_date?: string }
    | undefined;
  const startDate = timeline?.start_date;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");

  // Time-based progress — percent of the engagement window that's elapsed
  let elapsedPct = 0;
  let timeNote = "Engagement in motion.";
  if (startDate && delivery?.date) {
    const start = new Date(startDate).getTime();
    const end = new Date(delivery.date).getTime();
    const now = today.getTime();
    if (end > start) {
      elapsedPct = Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100));
      const daysToDelivery = Math.max(0, Math.round((end - now) / 86_400_000));
      timeNote =
        daysToDelivery === 0
          ? "Delivery is today."
          : `${daysToDelivery} day${daysToDelivery === 1 ? "" : "s"} to delivery.`;
    }
  }

  // Find the next non-start milestone so the user knows what they're aiming at
  const upcoming = (timeline?.milestones ?? [])
    .filter((m) => m.type !== "start" && m.date)
    .map((m) => ({ ...m, when: new Date(m.date) }))
    .filter((m) => m.when.getTime() > today.getTime())
    .sort((a, b) => a.when.getTime() - b.when.getTime());
  const nextMilestone = upcoming[0];

  const total = fin.total_value ?? 0;
  const cashPct = total > 0 ? Math.round((paidAmount / total) * 100) : 0;

  return (
    <PhaseHeader
      eyebrow="Engagement in progress"
      headline={
        nextMilestone
          ? `Next: ${nextMilestone.name}`
          : "Mid-flight"
      }
      meta={
        nextMilestone
          ? `${formatDate(nextMilestone.date)}`
          : startDate
            ? `Started ${formatDate(startDate)}`
            : ""
      }
      progress={elapsedPct}
      progressTone="brand"
      progressNote={timeNote}
    >
      <Stat
        label="Cash position"
        value={`${formatMoney(paidAmount, fin.currency)} of ${formatMoney(fin.total_value, fin.currency)}`}
        sub={
          cashPct === 0
            ? "No payments received yet."
            : `${cashPct}% received · ${formatMoney(total - paidAmount, fin.currency)} outstanding`
        }
        valueClass={cashPct >= 50 ? "text-success-500" : "text-ink"}
      />
      {nextMilestone && (
        <Stat
          label="Next milestone"
          value={nextMilestone.name}
          sub={formatDate(nextMilestone.date)}
        />
      )}
      {delivery && (
        <Stat
          label="Final delivery"
          value={formatDate(delivery.date)}
          sub="Source files release on this date."
        />
      )}
    </PhaseHeader>
  );
}

function PostDeliveryPanel({
  contract,
  paidAmount,
  today,
  delivery,
  deliveryPath,
}: {
  contract: Contract;
  paidAmount: number;
  today: Date;
  delivery: Milestone | undefined;
  deliveryPath: string | null;
}) {
  const fin = contract.extraction.financial;
  const total = fin.total_value ?? 0;
  const outstanding = Math.max(0, total - paidAmount);
  const exposurePct = total > 0 ? Math.round((outstanding / total) * 100) : 0;
  const dayCount = delivery
    ? Math.max(
        0,
        Math.round(
          (today.getTime() - new Date(delivery.date).getTime()) / 86_400_000,
        ),
      )
    : 0;
  const paymentDeadlineDefined =
    !fin.payment_terms_note?.toLowerCase().includes("placeholder");

  return (
    <PhaseHeader
      eyebrow="Post-delivery close-out"
      headline={paidAmount > 0 ? "Partially paid · awaiting balance" : "Awaiting payment"}
      meta={delivery ? `${formatDate(delivery.date)} → open` : "—"}
      progress={100}
      progressTone="success"
      progressNote={
        paidAmount > 0
          ? `${Math.round((paidAmount / total) * 100)}% received — chasing balance.`
          : "Work 100% delivered — awaiting payment."
      }
    >
      <Stat
        label="Financial exposure"
        value={formatMoney(outstanding, fin.currency)}
        valueClass="text-caution-700"
        sub={`${formatMoney(paidAmount, fin.currency)} received · ${exposurePct}% at risk`}
      />
      {delivery && deliveryPath && (
        <div>
          <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
            Days since delivery
          </dt>
          <dd className="mt-0.5 text-[14px] font-semibold text-ink">
            D+{dayCount} · {formatDate(today.toISOString().slice(0, 10))}
          </dd>
          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
            Delivered{" "}
            <EditableDate
              contractId={contract.contract_id}
              path={deliveryPath}
              value={delivery.date}
              original={delivery.date}
              label="Delivery milestone"
              display="formatted"
            />
          </div>
        </div>
      )}
      <Stat
        label="Payment deadline"
        value={paymentDeadlineDefined ? "Defined" : "Undefined in contract"}
        valueClass={paymentDeadlineDefined ? "text-ink" : "text-danger-500"}
        sub={
          fin.payment_terms_note ??
          `Trigger: ${fin.payment_schedule[0]?.trigger ?? "—"}`
        }
      />
    </PhaseHeader>
  );
}

function ClosedPanel({
  contract,
  paidAmount,
}: {
  contract: Contract;
  paidAmount: number;
}) {
  const fin = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { start_date?: string; milestones?: Milestone[] }
    | undefined;
  const startDate = timeline?.start_date;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
  const durationDays =
    startDate && delivery?.date
      ? Math.max(
          0,
          Math.round(
            (new Date(delivery.date).getTime() - new Date(startDate).getTime()) /
              86_400_000,
          ),
        )
      : null;

  return (
    <PhaseHeader
      eyebrow="Closed"
      headline="Paid in full"
      meta="Source files released · IP transferred"
      progress={100}
      progressTone="success"
      progressNote="Engagement complete. Send a goodwill close-out and request a testimonial."
    >
      <Stat
        label="Total received"
        value={formatMoney(paidAmount, fin.currency)}
        valueClass="text-success-500"
      />
      {durationDays != null && (
        <Stat
          label="Engagement duration"
          value={`${durationDays} day${durationDays === 1 ? "" : "s"}`}
          sub={
            startDate && delivery
              ? `${formatDate(startDate)} → ${formatDate(delivery.date)}`
              : undefined
          }
        />
      )}
    </PhaseHeader>
  );
}

/* ── shared layout ────────────────────────────────────────────── */

function PhaseHeader({
  eyebrow,
  headline,
  meta,
  progress,
  progressTone = "success",
  progressNote,
  children,
}: {
  eyebrow: string;
  headline: string;
  meta: string;
  /** 0–100, or null to hide the bar entirely */
  progress: number | null;
  progressTone?: "success" | "brand";
  progressNote: string;
  children: React.ReactNode;
}) {
  const barClass =
    progressTone === "brand" ? "bg-brand-500" : "bg-success-500";
  return (
    <>
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        {eyebrow}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <div className="text-[13px] font-semibold text-ink">{headline}</div>
        {meta && <div className="text-[11px] text-ink-muted">{meta}</div>}
      </div>

      {progress != null && (
        <>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-s200">
            <div
              className={`h-full transition-all ${barClass}`}
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
          <div className="mt-1 text-[11px] text-ink-muted">{progressNote}</div>
        </>
      )}
      {progress == null && (
        <div className="mt-2 text-[11px] text-ink-muted">{progressNote}</div>
      )}

      <dl className="mt-5 space-y-3.5">{children}</dl>
    </>
  );
}

function Stat({
  label,
  value,
  valueClass,
  sub,
}: {
  label: string;
  value: string;
  valueClass?: string;
  sub?: string;
}) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {label}
      </dt>
      <dd className={`mt-0.5 text-[14px] font-semibold ${valueClass ?? "text-ink"}`}>
        {value}
      </dd>
      {sub && <div className="mt-0.5 text-[11px] text-ink-muted">{sub}</div>}
    </div>
  );
}

// `EngagementPhase` re-exported so consumers can typecheck against this
// component's behaviour without re-importing from the status module.
export type { EngagementPhase };
