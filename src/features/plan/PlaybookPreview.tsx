import type { PlaybookScenario } from "@/types/contract";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, ShieldAlert } from "lucide-react";
import type { TabId } from "@/features/workspace/types";

interface PlaybookPreviewProps {
  scenarios: PlaybookScenario[];
  /** Switch to the Playbook tab when the user clicks "See full playbook". */
  onNavigate?: (tab: TabId) => void;
}

const LIKELIHOOD_RANK: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

/**
 * Surfaces the highest-likelihood contingency scenario as a "What if?" card on
 * the Now tab. Designed to bring the killer Playbook content forward — most
 * day-0 users wouldn't otherwise click tab #3 to discover it.
 */
export function PlaybookPreview({ scenarios, onNavigate }: PlaybookPreviewProps) {
  if (scenarios.length === 0) return null;
  const top = pickTopScenario(scenarios);
  const remaining = scenarios.length - 1;
  const firstStep = top.response_steps[0];

  return (
    <Card className="overflow-hidden bg-white ring-s200 shadow-soft">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
        <div
          aria-hidden="true"
          className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-50 text-brand-700"
        >
          <ShieldAlert className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="brand" size="sm">What if?</Badge>
            <Badge variant={likelihoodVariant(top.likelihood)} size="sm">
              {String(top.likelihood).toLowerCase()} likelihood
            </Badge>
          </div>
          <h3 className="mt-1.5 text-[15px] font-bold leading-snug text-ink">
            {top.scenario}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
            <span className="font-semibold text-ink-soft">Trigger — </span>
            {top.trigger}
          </p>

          {firstStep && (
            <div className="mt-3 rounded-md border border-s200 bg-s100/40 px-3 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                Step 1 of {top.response_steps.length}
              </div>
              <p className="mt-0.5 text-[12.5px] leading-snug text-ink">
                {firstStep}
              </p>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-[11.5px] text-ink-muted">
              {remaining > 0
                ? `+${remaining} more scenario${remaining === 1 ? "" : "s"} pre-mapped.`
                : "Pre-mapped response ready when you need it."}
            </span>
            {onNavigate && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigate("playbook")}
                className="gap-1 text-[12px]"
              >
                See full playbook
                <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function pickTopScenario(scenarios: PlaybookScenario[]): PlaybookScenario {
  const sorted = [...scenarios].sort(
    (a, b) =>
      (LIKELIHOOD_RANK[String(b.likelihood).toUpperCase()] ?? 0) -
      (LIKELIHOOD_RANK[String(a.likelihood).toUpperCase()] ?? 0),
  );
  return sorted[0]!;
}

function likelihoodVariant(
  likelihood: string,
): "danger" | "caution" | "neutral" {
  const u = String(likelihood).toUpperCase();
  if (u === "HIGH") return "danger";
  if (u === "MEDIUM") return "caution";
  return "neutral";
}

export default PlaybookPreview;
