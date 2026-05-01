import type { Contract, Milestone, Timeline } from "@/types/contract";
import { useEffect, useState } from "react";
import { PaymentLadder } from "@/features/plan/PaymentLadder";
import { PhaseAside } from "@/features/plan/PhaseAside";
import { TodayActions } from "@/features/plan/TodayActions";
import { OperationalRisks } from "@/features/risks/OperationalRisks";
import { NextBestAction } from "@/features/plan/NextBestAction";
import { CriticalFlagsBanner } from "@/features/plan/CriticalFlagsBanner";
import { EngagementBrief } from "@/features/plan/EngagementBrief";
import { ResourcesChecklist } from "@/features/plan/ResourcesChecklist";
import { PlaybookPreview } from "@/features/plan/PlaybookPreview";
import { TasksOverview } from "@/features/plan/TasksOverview";
import { listPaidIds, subscribe } from "@/lib/api/payments";
import { deriveEngagementPhase } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import type { TabId } from "@/features/workspace/types";

interface PlanTabProps {
  contract: Contract;
  /** Lets day-0 surfaces (e.g. PlaybookPreview) jump to other tabs. */
  onNavigate?: (tab: TabId) => void;
}

export function PlanTab({ contract, onNavigate }: PlanTabProps) {
  const timeline = contract.extraction.timeline as Timeline | undefined;
  const milestones = timeline?.milestones ?? [];
  const bottlenecks = contract.intelligence?.bottlenecks ?? [];
  const earlyWarnings = contract.intelligence?.early_warning_indicators ?? [];

  const [paidIds, setPaidIds] = useState<Set<string>>(
    () => new Set(listPaidIds(contract.contract_id)),
  );
  useEffect(() => {
    const update = () => setPaidIds(new Set(listPaidIds(contract.contract_id)));
    update();
    return subscribe(update);
  }, [contract.contract_id]);

  // Mobile: show only the primary task by default; reveal everything else on demand.
  const [showMore, setShowMore] = useState(false);

  const fin = contract.extraction.financial;
  const paid = fin.payment_schedule.reduce(
    (acc, e) => acc + (paidIds.has(e.id) ? e.amount_numeric : 0),
    0,
  );
  const delivery = (milestones as Milestone[]).find((m) => m.type === "delivery");
  const phase = deriveEngagementPhase({
    totalValue: fin.total_value,
    paidAmount: paid,
    deliveryDate: delivery?.date ?? null,
    startDate: timeline?.start_date ?? null,
  });

  const showOperationalRisks =
    phase !== "closed" &&
    phase !== "post-delivery" &&
    (bottlenecks.length > 0 || earlyWarnings.length > 0);

  const criticalFlags = contract.intelligence?.critical_flags ?? [];
  const executiveSummary = contract.intelligence?.executive_summary;
  const resources = contract.workflow?.resource_requirements ?? [];
  const scenarios = contract.intelligence?.contingency_playbook ?? [];

  // Day-0 / pre-payment-chasing engagements lead with the Critical Flags
  // banner in its dramatic "lead" form. Once the user is post-delivery and
  // chasing payment, the banner reverts to compact so it doesn't compete
  // with the NextBestAction.
  const flagsVariant: "lead" | "compact" =
    phase === "post-delivery" || phase === "closed" ? "compact" : "lead";

  return (
    <div className="space-y-10 lg:space-y-12">
      {criticalFlags.length > 0 && (
        <CriticalFlagsBanner flags={criticalFlags} variant={flagsVariant} />
      )}

      {/* Two-column shell: primary task on the left, supporting context on the right. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <div className="space-y-6">
          <NextBestAction contract={contract} />
          {/* Surfaces the killer Playbook content inline so day-0 users see
              the "we've thought of every scenario" payoff without navigating. */}
          {scenarios.length > 0 && (
            <PlaybookPreview scenarios={scenarios} onNavigate={onNavigate} />
          )}
          <TodayActions contract={contract} />
        </div>

        {/* Right rail — collapses to a "Show more" reveal on mobile so the user
            sees only the primary task at first paint on small screens. */}
        <aside
          className={`space-y-4 lg:block ${showMore ? "block" : "hidden lg:block"}`}
          aria-label="Engagement context"
        >
          <PhaseAside contract={contract} />
          <TasksOverview contract={contract} />
          {executiveSummary && <EngagementBrief summary={executiveSummary} />}
          {resources.length > 0 && (
            <ResourcesChecklist
              contractId={contract.contract_id}
              resources={resources}
            />
          )}
        </aside>
      </div>

      {/* Mobile-only "Show more" reveal */}
      <div className="lg:hidden">
        {!showMore && (
          <Button
            variant="outline"
            onClick={() => setShowMore(true)}
            className="mx-auto flex w-full items-center justify-center gap-1.5"
          >
            Show engagement context <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Always-visible secondary sections — but on mobile only after Show more */}
      <div className={`space-y-10 ${showMore ? "block" : "hidden lg:block"}`}>
        <PaymentLadder
          financial={contract.extraction.financial}
          milestones={milestones}
        />
        {showOperationalRisks && (
          <OperationalRisks
            bottlenecks={bottlenecks}
            earlyWarnings={earlyWarnings}
          />
        )}
      </div>
    </div>
  );
}

export default PlanTab;
