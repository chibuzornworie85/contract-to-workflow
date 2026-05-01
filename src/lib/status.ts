/**
 * Single source of truth for state vocabulary across the app.
 *
 * Every status badge, dot, or stripe should map to one of these five base
 * states (independent of severity/level). Severity for things like risks
 * — CRITICAL/HIGH/MEDIUM/LOW — stays separate via {@link SEVERITY}.
 */

export type Status = "done" | "active" | "pending" | "risk" | "empty";

export interface StatusToken {
  /** Short human label rendered in badges. */
  label: string;
  /** Badge variant (matches our Badge component). */
  variant: "success" | "caution" | "brand" | "danger" | "neutral";
  /** Tailwind class for a small dot indicator. */
  dotClass: string;
  /** Tailwind class for a wider stripe (cards / row prefixes). */
  stripeClass: string;
}

export const STATUS: Record<Status, StatusToken> = {
  done: {
    label: "Done",
    variant: "success",
    dotClass: "bg-success-500",
    stripeClass: "bg-success-500",
  },
  active: {
    label: "Active",
    variant: "caution",
    dotClass: "bg-caution-500",
    stripeClass: "bg-caution-400",
  },
  pending: {
    label: "Pending",
    variant: "brand",
    dotClass: "bg-brand-500",
    stripeClass: "bg-brand-400",
  },
  risk: {
    label: "At risk",
    variant: "danger",
    dotClass: "bg-danger-500",
    stripeClass: "bg-danger-400",
  },
  empty: {
    label: "—",
    variant: "neutral",
    dotClass: "bg-ink-faint",
    stripeClass: "bg-s200",
  },
};

/* ── severity is orthogonal to status ─────────────────────────── */

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export const SEVERITY: Record<Severity, { variant: StatusToken["variant"]; label: string }> = {
  CRITICAL: { variant: "danger", label: "Critical" },
  HIGH: { variant: "danger", label: "High" },
  MEDIUM: { variant: "caution", label: "Medium" },
  LOW: { variant: "neutral", label: "Low" },
};

/** Coerce free-form engine status strings into our canonical {@link Status}. */
export function normalizeStatus(raw: string | null | undefined): Status {
  const t = (raw ?? "").toLowerCase();
  if (!t) return "empty";
  if (/done|met|delivered|paid|sent|complete|closed|active$/.test(t)) {
    if (t === "active") return "active";
    return "done";
  }
  if (/active|in[- ]progress|now/.test(t)) return "active";
  if (/outstanding|overdue|critical|risk|incomplete|at[- ]risk/.test(t)) return "risk";
  if (/pending|implicit|upcoming|open|unfilled|future|ahead/.test(t)) return "pending";
  return "empty";
}

/** Engagement-phase derivation from contract financial + timeline state. */
export type EngagementPhase =
  | "pre-signing"
  | "in-progress"
  | "post-delivery"
  | "closed";

interface EngagementInputs {
  totalValue: number | null;
  paidAmount: number;
  deliveryDate: string | null;
  startDate: string | null;
  today?: Date;
}

export function deriveEngagementPhase({
  totalValue,
  paidAmount,
  deliveryDate,
  startDate,
  today = new Date(),
}: EngagementInputs): EngagementPhase {
  if (totalValue != null && paidAmount >= totalValue && totalValue > 0) {
    return "closed";
  }
  if (deliveryDate) {
    const d = new Date(deliveryDate);
    if (d < today) return "post-delivery";
  }
  if (startDate) {
    const s = new Date(startDate);
    if (s <= today) return "in-progress";
  }
  return "pre-signing";
}

export const PHASE_LABEL: Record<EngagementPhase, string> = {
  "pre-signing": "Pre-signing",
  "in-progress": "In progress",
  "post-delivery": "Post-delivery · awaiting payment",
  closed: "Closed · paid in full",
};

export const PHASE_STATUS: Record<EngagementPhase, Status> = {
  "pre-signing": "pending",
  "in-progress": "active",
  "post-delivery": "risk",
  closed: "done",
};

