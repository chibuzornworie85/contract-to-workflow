import { useEffect, useState } from "react";
import type { Contract, Milestone } from "@/types/contract";
import { formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Send, Sparkles } from "lucide-react";
import { listPaidIds, subscribe } from "@/lib/api/payments";
import { toast } from "sonner";
import { logActivity } from "@/lib/api/activity";
import {
  deriveEngagementPhase,
  PHASE_LABEL,
  PHASE_STATUS,
  STATUS,
} from "@/lib/status";

interface NextBestActionProps {
  contract: Contract;
  today?: Date;
}

interface NextAction {
  headline: string;
  rationale: string;
  primary: { label: string; onClick: () => void };
  secondary?: { label: string; onClick: () => void };
  status: keyof typeof STATUS;
}

/**
 * The single most important card on the Plan tab. Picks one task based on
 * engagement phase + payment state, and presents it as the hero. Everything
 * else on the Plan tab is supporting context.
 */
export function NextBestAction({ contract, today = new Date() }: NextBestActionProps) {
  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribe(update);
  }, [contract.contract_id]);

  const action = pickAction(contract, paidIds, today);
  const phase = derivePhase(contract, paidIds, today);
  const phaseStatus = STATUS[PHASE_STATUS[phase]];

  return (
    <Card
      className={`relative overflow-hidden bg-white p-6 ring-s200 shadow-card ${
        action.status === "risk" ? "ring-danger-100" : ""
      }`}
    >
      <span
        className={`absolute inset-y-0 left-0 w-1.5 ${STATUS[action.status].stripeClass}`}
        aria-hidden="true"
      />
      <div className="ml-2">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge variant={STATUS[action.status].variant} size="sm" className="gap-1">
            <Sparkles className="h-3 w-3" /> Next best action
          </Badge>
          <Badge variant={phaseStatus.variant} size="sm">
            {PHASE_LABEL[phase]}
          </Badge>
        </div>
        <h2 className="font-display text-2xl font-bold leading-tight text-ink">
          {action.headline}
        </h2>
        <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-ink-soft">
          {action.rationale}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={action.primary.onClick} className="gap-1.5">
            <Send className="h-3.5 w-3.5" /> {action.primary.label}
          </Button>
          {action.secondary && (
            <Button
              onClick={action.secondary.onClick}
              variant="outline"
              className="gap-1.5"
            >
              {action.secondary.label}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function derivePhase(
  contract: Contract,
  paidIds: Set<string>,
  today: Date,
) {
  const fin = contract.extraction.financial;
  const paid = fin.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[]; start_date?: string }
    | undefined;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
  return deriveEngagementPhase({
    totalValue: fin.total_value,
    paidAmount: paid,
    deliveryDate: delivery?.date ?? null,
    startDate: timeline?.start_date ?? null,
    today,
  });
}

function pickAction(
  contract: Contract,
  paidIds: Set<string>,
  today: Date,
): NextAction {
  const fin = contract.extraction.financial;
  const inv = fin.invoice_reference;
  const phase = derivePhase(contract, paidIds, today);
  const totalDue = formatMoney(fin.total_value, fin.currency);

  const timeline = contract.extraction.timeline as { milestones?: Milestone[] } | undefined;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
  const dPlus = delivery
    ? Math.max(0, Math.round((today.getTime() - new Date(delivery.date).getTime()) / 86_400_000))
    : 0;

  if (phase === "closed") {
    return {
      headline: "All payments received. Send the goodwill close-out.",
      rationale:
        "Confirm IP transfer, ship source files, and ask for a testimonial while the engagement is fresh.",
      status: "done",
      primary: {
        label: "Send close-out email",
        onClick: () =>
          toast.success("Close-out drafted", {
            description: "Would route through Gmail / Slack when connected.",
          }),
      },
    };
  }

  if (phase === "post-delivery") {
    // Pick the right ladder step based on D+
    const step = pickLadderStep(dPlus);
    return {
      headline: step.headline.replace("{amount}", totalDue).replace("{inv}", inv ? `#${inv}` : ""),
      rationale: step.rationale.replace("{dPlus}", String(dPlus)),
      status: dPlus >= 14 ? "risk" : "active",
      primary: {
        label: step.primary,
        onClick: () => {
          logActivity({
            contractId: contract.contract_id,
            kind: "payment.reminder.sent",
            message: `${step.primary} sent`,
            detail: inv ? `Invoice #${inv}` : undefined,
          });
          toast.success(`${step.primary} sent`, {
            description: inv
              ? `Invoice #${inv} · ${totalDue} outstanding · D+${dPlus}`
              : undefined,
          });
        },
      },
      secondary: {
        label: "Preview email",
        onClick: () =>
          toast.info("Preview ready", {
            description: "Would open the draft for review before sending.",
          }),
      },
    };
  }

  if (phase === "in-progress") {
    return pickInProgressAction(contract, today, dPlus, delivery);
  }

  // pre-signing
  return {
    headline: "Contract isn't signed yet. Resolve open terms first.",
    rationale:
      "Fill payment-term placeholders, lock acceptance criteria, and confirm scope before the work starts.",
    status: "pending",
    primary: {
      label: "Open contract",
      onClick: () =>
        toast.info("Switch to the Reference tab", {
          description: "Press 4 or click Reference in the tab list.",
        }),
    },
  };
}

/**
 * In-progress action picker — day-aware so freshly signed engagements get
 * "confirm kickoff", mid-flight ones get "next deliverable", and ones nearing
 * delivery get "delivery prep". Replaces the generic "send check-in" copy.
 */
function pickInProgressAction(
  contract: Contract,
  today: Date,
  _dPlus: number,
  _delivery: Milestone | undefined,
): NextAction {
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[]; start_date?: string }
    | undefined;
  const startDate = timeline?.start_date ? new Date(timeline.start_date) : null;
  const daysSinceStart = startDate
    ? Math.round((today.getTime() - startDate.getTime()) / 86_400_000)
    : null;

  // Find the next upcoming milestone (other than start) — that's the user's
  // next concrete commitment. Sort ascending by date and pick the first
  // future one.
  const upcoming = (timeline?.milestones ?? [])
    .filter((m) => m.type !== "start" && m.date)
    .map((m) => ({ ...m, when: new Date(m.date) }))
    .filter((m) => m.when.getTime() > today.getTime())
    .sort((a, b) => a.when.getTime() - b.when.getTime());
  const next = upcoming[0];

  const client = contract.extraction.parties.find((p) => p.role === "Client");
  const clientFirst = client?.name?.split(" ")[0] ?? "the client";

  // ── Day 0–7: kickoff window ────────────────────────────────────
  if (daysSinceStart != null && daysSinceStart <= 7) {
    const inDays = next ? daysUntil(today, next.when) : null;
    return {
      headline: `Confirm kickoff with ${clientFirst}.`,
      rationale: next
        ? `Engagement starts ${formatRelativeStart(daysSinceStart)}. Acknowledge the brief, confirm scope, and lock the next milestone — "${next.name}" in ${inDays} day${inDays === 1 ? "" : "s"}.`
        : `Engagement starts ${formatRelativeStart(daysSinceStart)}. Acknowledge the brief, confirm scope, and request any missing kickoff materials before work begins.`,
      status: "active",
      primary: {
        label: "Send kickoff confirmation",
        onClick: () => {
          logActivity({
            contractId: contract.contract_id,
            kind: "deliverable.signoff.sent",
            message: "Kickoff confirmation drafted",
          });
          toast.success("Kickoff confirmation drafted", {
            description:
              "Would route through your email integration with the contract's start date attached.",
          });
        },
      },
      secondary: {
        label: "Open contract",
        onClick: () =>
          toast.info("Switch to the Reference tab", {
            description: "Press 4 or click Reference in the tab list.",
          }),
      },
    };
  }

  // ── Mid-flight: next milestone is upcoming ─────────────────────
  if (next) {
    const inDays = daysUntil(today, next.when);
    const isClose = inDays <= 5;
    return {
      headline:
        next.type === "delivery"
          ? `Delivery in ${inDays} day${inDays === 1 ? "" : "s"} — start the wrap-up.`
          : `Next up: ${next.name} in ${inDays} day${inDays === 1 ? "" : "s"}.`,
      rationale:
        next.type === "delivery"
          ? `Final assets, sign-off doc, and invoice should ship together. Anchor ${clientFirst}'s expectations now to avoid a last-minute scope creep.`
          : `Send ${clientFirst} a status update referencing this milestone. Surface blockers early — momentum slows quietly.`,
      status: isClose ? "active" : "pending",
      primary: {
        label: next.type === "delivery" ? "Draft delivery email" : "Send status update",
        onClick: () => {
          logActivity({
            contractId: contract.contract_id,
            kind: "deliverable.signoff.sent",
            message:
              next.type === "delivery"
                ? "Delivery email drafted"
                : "Status update drafted",
            detail: `Re: ${next.name}`,
          });
          toast.success(
            next.type === "delivery" ? "Delivery email drafted" : "Status update drafted",
            { description: `Linked to "${next.name}" milestone.` },
          );
        },
      },
      secondary: {
        label: "View timeline",
        onClick: () =>
          toast.info("Switch to the Timeline tab", {
            description: "Press 2 or click Timeline in the tab list.",
          }),
      },
    };
  }

  // ── No upcoming milestones, but project is in progress ─────────
  return {
    headline: `Send ${clientFirst} a check-in.`,
    rationale:
      "No specific milestones flagged this week. A short progress note keeps momentum and surfaces blockers before they cost you a sprint.",
    status: "active",
    primary: {
      label: "Send check-in",
      onClick: () =>
        toast.success("Check-in drafted", {
          description: "Would route through your connected email integration.",
        }),
    },
  };
}

function daysUntil(today: Date, target: Date): number {
  return Math.max(0, Math.round((target.getTime() - today.getTime()) / 86_400_000));
}

function formatRelativeStart(daysSinceStart: number): string {
  if (daysSinceStart <= 0) return "today";
  if (daysSinceStart === 1) return "yesterday";
  return `${daysSinceStart} days ago`;
}

function pickLadderStep(dPlus: number): {
  headline: string;
  rationale: string;
  primary: string;
} {
  if (dPlus < 7) {
    return {
      headline: "Send Norman the warm payment reminder.",
      rationale:
        "{amount} on Invoice {inv} is D+{dPlus}. Friendly nudge. No accusations — just a check-in to make sure the invoice landed.",
      primary: "Send D+7 reminder",
    };
  }
  if (dPlus < 14) {
    return {
      headline: "Time for the formal D+14 notice.",
      rationale:
        "{amount} on Invoice {inv} is D+{dPlus}. Cite the UK Late Payment Act if applicable — statutory interest of 8% above base rate is enforceable from this point.",
      primary: "Send formal notice",
    };
  }
  if (dPlus < 21) {
    return {
      headline: "Send the D+21 final demand.",
      rationale:
        "{amount} on Invoice {inv} is D+{dPlus}. Reference the dispute clause. Offer a good-faith call before escalating.",
      primary: "Send final demand",
    };
  }
  return {
    headline: "Issue notice of dispute.",
    rationale:
      "{amount} on Invoice {inv} is D+{dPlus}. The contractual dispute resolution path begins now. CC legal counsel if available.",
    primary: "Issue notice of dispute",
  };
}
