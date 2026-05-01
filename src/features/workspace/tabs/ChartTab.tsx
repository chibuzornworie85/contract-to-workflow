import type { Contract, Timeline, Deliverable, WorkflowPhase, CashFlowAnalysis, LeverageAnalysis, PhaseIntelligenceEntry } from "@/types/contract";
import { Gantt } from "@/features/timeline/Gantt";
import { PhaseList } from "@/features/workflow/PhaseList";
import { EngagementStory } from "@/features/workflow/EngagementStory";
import { HealthDashboard } from "@/features/health/HealthDashboard";
import { CashFlowChart } from "@/features/charts/CashFlowChart";
import { LeverageTrajectory } from "@/features/charts/LeverageTrajectory";
import { DataState } from "@/components/ui/data-state";
import type { TabId } from "@/features/workspace/types";

interface ChartTabProps {
  contract: Contract;
  /** Lets the Health drilldown jump to other tabs when the user wants to act. */
  onNavigate?: (tab: TabId) => void;
}

export function ChartTab({ contract, onNavigate }: ChartTabProps) {
  const timeline = contract.extraction.timeline as Timeline | undefined;
  const deliverables =
    (contract.extraction.obligations.deliverables as Deliverable[]) ?? [];
  const workflowPhases: WorkflowPhase[] = contract.workflow?.phases ?? [];
  const scores = contract.scores;
  const cashFlow = contract.intelligence?.cash_flow_analysis as CashFlowAnalysis | undefined;
  const leverage = contract.intelligence?.leverage_analysis as LeverageAnalysis | undefined;
  const phaseIntel: PhaseIntelligenceEntry[] = contract.intelligence?.phase_intelligence ?? [];

  const hasAnyTimeline = !!timeline || workflowPhases.length > 0 || phaseIntel.length > 0;

  return (
    <div className="space-y-8">
      <EngagementStory contract={contract} />
      {scores && (
        <HealthDashboard
          contract={contract}
          scores={scores}
          onNavigate={onNavigate}
        />
      )}
      {(cashFlow || leverage) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cashFlow && <CashFlowChart analysis={cashFlow} />}
          {leverage && <LeverageTrajectory analysis={leverage} />}
        </div>
      )}
      <DataState
        empty={
          !hasAnyTimeline
            ? "Engine output didn't include timeline or workflow data."
            : null
        }
      >
        {timeline && (
          <Gantt
            timeline={timeline}
            deliverables={deliverables}
            workflowPhases={workflowPhases}
            criticalPath={contract.workflow?.critical_path ?? []}
          />
        )}
        {(workflowPhases.length > 0 || phaseIntel.length > 0) && (
          <PhaseList
            contract={contract}
            phases={workflowPhases}
            intelligence={phaseIntel}
          />
        )}
      </DataState>
    </div>
  );
}

export default ChartTab;
