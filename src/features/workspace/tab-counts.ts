import type { Contract, Milestone } from "@/types/contract";
import { listPaidIds } from "@/lib/api/payments";

/**
 * Per-tab counters surfaced as small dots/badges next to each tab label.
 * Used by `WorkspaceTabs` to give scanners a sense of what's pending without
 * forcing them to click each tab. Returning numbers (not booleans) lets the
 * UI choose how to render — number badge for >0, dot when truthy, etc.
 *
 * Keep this purely derivable from the contract + payment store. Anything
 * stateful (filters, completion overrides) should *also* live in here so
 * the tab counts stay in sync with what the user actually sees inside.
 */
export interface TabCounts {
  /** Now tab — open / overdue actions on the user's plate. */
  plan: { overdue: number; today: number };
  /** Timeline tab — overdue or imminent milestones. */
  chart: { overdue: number };
  /** Playbook tab — high-likelihood scenarios worth pre-thinking. */
  playbook: { high: number };
  /** Reference tab has no counter — it's static contract data. */
  contract: undefined;
}

export function deriveTabCounts(contract: Contract, today = new Date()): TabCounts {
  return {
    plan: derivePlanCounts(contract, today),
    chart: deriveChartCounts(contract, today),
    playbook: derivePlaybookCounts(contract),
    contract: undefined,
  };
}

function derivePlanCounts(contract: Contract, today: Date): TabCounts["plan"] {
  const fin = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[] }
    | undefined;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
  const paidIds = new Set(listPaidIds(contract.contract_id));
  const totalPaid = fin.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );
  const outstanding = (fin.total_value ?? 0) - totalPaid;

  let overdue = 0;
  let todayCount = 0;
  // Outstanding payment past delivery + 7d grace counts as overdue
  if (outstanding > 0 && delivery) {
    const dueBy = addDays(new Date(delivery.date), 7);
    if (dueBy < startOfDay(today)) overdue += 1;
  }

  // Escalation ladder steps "today / tomorrow" relative to delivery
  if (delivery) {
    const anchor = new Date(delivery.date);
    const ladder = [0, 7, 14, 21, 30];
    for (const offset of ladder) {
      const stepDate = addDays(anchor, offset);
      const days = Math.round(
        (stepDate.getTime() - startOfDay(today).getTime()) / 86_400_000,
      );
      if (days >= 0 && days <= 1) todayCount += 1;
    }
  }

  return { overdue, today: todayCount };
}

function deriveChartCounts(contract: Contract, today: Date): TabCounts["chart"] {
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[] }
    | undefined;
  if (!timeline?.milestones) return { overdue: 0 };
  let overdue = 0;
  for (const m of timeline.milestones) {
    if (!m.date) continue;
    const d = new Date(m.date);
    if (d < startOfDay(today) && m.type !== "delivery") overdue += 1;
  }
  return { overdue };
}

function derivePlaybookCounts(contract: Contract): TabCounts["playbook"] {
  const scenarios = contract.intelligence?.contingency_playbook ?? [];
  const high = scenarios.filter((s) => s.likelihood === "HIGH").length;
  return { high };
}

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}
