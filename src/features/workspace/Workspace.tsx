import { useEffect, useState } from "react";
import type { Contract, Milestone } from "@/types/contract";
import { findPartyByRole } from "@/lib/contract";
import { WorkspaceTabs } from "@/features/workspace/WorkspaceTabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TabId } from "@/features/workspace/types";
import { Send, FileText, Sparkles } from "lucide-react";
import { listPaidIds, subscribe } from "@/lib/api/payments";
import { deriveEngagementPhase, PHASE_LABEL, type EngagementPhase } from "@/lib/status";
import { formatMoney } from "@/lib/format";

interface WorkspaceProps {
  contract: Contract;
  activeTab: TabId;
  onActiveTabChange: (next: TabId) => void;
  /** Open the cross-engagement Dashboard sheet (used by the breadcrumb). */
  onOpenDashboard: () => void;
}

export function Workspace({
  contract,
  activeTab,
  onActiveTabChange,
  onOpenDashboard,
}: WorkspaceProps) {
  const client = findPartyByRole(contract.extraction.parties, "Client");
  const provider = findPartyByRole(contract.extraction.parties, "Service Provider");
  const invoice = contract.extraction.financial.invoice_reference;
  const fin = contract.extraction.financial;
  const timeline = contract.extraction.timeline as
    | { milestones?: Milestone[]; start_date?: string }
    | undefined;
  const delivery = timeline?.milestones?.find((m) => m.type === "delivery");

  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribe(update);
  }, [contract.contract_id]);

  const paid = fin.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );
  const phase = deriveEngagementPhase({
    totalValue: fin.total_value,
    paidAmount: paid,
    deliveryDate: delivery?.date ?? null,
    startDate: timeline?.start_date ?? null,
  });
  const dPlus = delivery
    ? Math.max(0, Math.round((Date.now() - new Date(delivery.date).getTime()) / 86_400_000))
    : 0;

  const engagementFull = client && provider
    ? `${client.name.split(" ")[0]} × ${provider.name} · ${guessTitle(contract)}`
    : "Untitled engagement";

  const headline = pickHeadline(phase, paid, fin.total_value, fin.currency, dPlus);
  const heroAction = pickHeroAction(phase, dPlus);

  return (
    <main id="main-content" className="flex-1 overflow-x-hidden pb-16" tabIndex={-1}>
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 px-4 py-4 text-[12px] text-ink-muted sm:px-8">
        <button
          type="button"
          onClick={onOpenDashboard}
          className="rounded transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          Dashboard
        </button>
        <span className="text-ink-faint" aria-hidden="true">›</span>
        <span>Engagements</span>
        <span className="text-ink-faint" aria-hidden="true">›</span>
        <span className="text-ink" aria-current="page">{engagementFull}</span>
      </nav>

      <section
        className={`relative mx-4 overflow-hidden rounded-2xl border bg-white p-5 shadow-card sm:mx-8 sm:p-7 ${heroAccent(phase, dPlus).borderClass}`}
      >
        {/* Phase-tinted accent bar on the left edge — replaces the dark hero band.
            The bar carries the urgency/state colour without darkening the whole panel. */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-1.5 ${heroAccent(phase, dPlus).barClass}`}
        />

        {/* Top row: state chips */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {renderStatusChip(phase, paid, fin.total_value, fin.currency, dPlus)}
          {client && provider && (
            <Badge variant="neutral" size="md">{`${client.name.split(" ")[0]} × ${provider.name.split(" ")[0]}`}</Badge>
          )}
          {invoice && <Badge variant="neutral" size="md">Invoice #{invoice}</Badge>}
        </div>

        {/* Headline number — what the user most needs to know in one glance */}
        <div className="flex items-baseline gap-3">
          <h1
            className={`font-display text-[44px] font-black leading-none tracking-tight sm:text-[64px] ${heroAccent(phase, dPlus).numberClass}`}
            data-tour="hero-number"
          >
            {headline.value}
          </h1>
          <div className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            {headline.label}
          </div>
        </div>

        {/* Engagement title + action */}
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="text-[13px] leading-tight text-ink-soft">
            {guessTitle(contract)}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => onActiveTabChange(heroAction.targetTab)}
            >
              {heroAction.icon}
              {heroAction.label}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onActiveTabChange(heroAction.targetTab === "plan" ? "contract" : "plan")}
            >
              <FileText className="h-3.5 w-3.5" /> {heroAction.targetTab === "plan" ? "Contract" : "Action plan"}
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-4 mt-6 sm:mx-8">
        <WorkspaceTabs contract={contract} active={activeTab} onActiveChange={onActiveTabChange} />
      </section>
    </main>
  );
}

/* ── helpers ─────────────────────────────────────────────────── */

/**
 * Phase-tinted accent for the hero — replaces the all-dark hero band with a
 * lighter card that picks up its urgency from a left edge bar + the headline
 * number colour. Keeps the page rhythm calm; reserves intensity for state.
 */
function heroAccent(
  phase: EngagementPhase,
  dPlus: number,
): { barClass: string; borderClass: string; numberClass: string } {
  if (phase === "closed") {
    return {
      barClass: "bg-success-500",
      borderClass: "border-success-100",
      numberClass: "text-success-500",
    };
  }
  if (phase === "post-delivery") {
    if (dPlus >= 14) {
      return {
        barClass: "bg-danger-500",
        borderClass: "border-danger-100",
        numberClass: "text-danger-500",
      };
    }
    return {
      barClass: "bg-caution-500",
      borderClass: "border-caution-100",
      numberClass: "text-caution-700",
    };
  }
  if (phase === "in-progress") {
    return {
      barClass: "bg-brand-500",
      borderClass: "border-brand-100",
      numberClass: "text-ink",
    };
  }
  return {
    barClass: "bg-ink/30",
    borderClass: "border-s200",
    numberClass: "text-ink",
  };
}

function pickHeadline(
  phase: EngagementPhase,
  paid: number,
  total: number | null,
  currency: string,
  dPlus: number,
): { value: string; label: string } {
  if (phase === "closed") {
    return { value: formatMoney(paid, currency), label: "Paid in full" };
  }
  if (phase === "post-delivery") {
    const outstanding = (total ?? 0) - paid;
    return {
      value: formatMoney(outstanding, currency),
      label: `Outstanding · D+${dPlus}`,
    };
  }
  if (phase === "in-progress") {
    return {
      value: formatMoney(total, currency),
      label: "Engagement value · in progress",
    };
  }
  return { value: formatMoney(total, currency), label: "Engagement value" };
}

interface HeroAction {
  label: string;
  icon: React.ReactNode;
  targetTab: TabId;
}

function pickHeroAction(phase: EngagementPhase, dPlus: number): HeroAction {
  if (phase === "closed") {
    return {
      label: "Send goodwill close-out",
      icon: <Sparkles className="h-3.5 w-3.5" />,
      targetTab: "plan",
    };
  }
  if (phase === "post-delivery") {
    return {
      label:
        dPlus >= 21
          ? "Send final demand"
          : dPlus >= 14
            ? "Send formal notice"
            : "Send payment reminder",
      icon: <Send className="h-3.5 w-3.5" />,
      targetTab: "plan",
    };
  }
  if (phase === "in-progress") {
    return {
      label: "Send check-in",
      icon: <Send className="h-3.5 w-3.5" />,
      targetTab: "plan",
    };
  }
  return {
    label: "Open contract reference",
    icon: <FileText className="h-3.5 w-3.5" />,
    targetTab: "contract",
  };
}

function renderStatusChip(
  phase: EngagementPhase,
  paid: number,
  total: number | null,
  currency: string,
  dPlus: number,
) {
  if (phase === "closed") {
    return (
      <Badge variant="success" size="md">
        Paid in full · {formatMoney(paid, currency)}
      </Badge>
    );
  }
  if (phase === "post-delivery") {
    const outstanding = (total ?? 0) - paid;
    void outstanding;
    return (
      <Badge variant={dPlus >= 14 ? "danger" : "caution"} size="md">
        {dPlus >= 14 ? "Action required" : "Awaiting payment"} · D+{dPlus}
      </Badge>
    );
  }
  if (phase === "in-progress") {
    return <Badge variant="caution" size="md">In progress</Badge>;
  }
  return (
    <Badge variant="neutral" size="md">
      {PHASE_LABEL[phase]}
    </Badge>
  );
}

function guessTitle(contract: Contract): string {
  const d = contract.extraction.obligations.deliverables?.[0];
  return d?.name ?? "Engagement workspace";
}
