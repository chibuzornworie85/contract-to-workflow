import type { Contract } from "@/types/contract";
import { PlaybookHero } from "@/features/playbook/PlaybookHero";
import { PlaybookScenarios } from "@/features/playbook/PlaybookScenarios";
import { SilenceLadder } from "@/features/playbook/SilenceLadder";
import { TemplateLibrary } from "@/features/playbook/TemplateLibrary";
import { RiskMitigations } from "@/features/playbook/RiskMitigations";

export function PlaybookTab({ contract }: { contract: Contract }) {
  const scenarios = contract.intelligence?.contingency_playbook ?? [];
  const mitigations = contract.intelligence?.risk_mitigations ?? [];

  return (
    <div className="space-y-10">
      <PlaybookHero contract={contract} />
      {scenarios.length > 0 && <PlaybookScenarios scenarios={scenarios} />}
      {mitigations.length > 0 && <RiskMitigations mitigations={mitigations} />}
      <SilenceLadder />
      <TemplateLibrary contract={contract} />
    </div>
  );
}

export default PlaybookTab;
