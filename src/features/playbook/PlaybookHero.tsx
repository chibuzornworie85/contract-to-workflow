import type { Contract, PlaybookScenario } from "@/types/contract";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert, Sparkles } from "lucide-react";

interface PlaybookHeroProps {
  contract: Contract;
}

const LIKELIHOOD_RANK: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };

/**
 * Hero card for the Playbook tab — same energy as PlaybookPreview on the Now
 * tab, but framed as the chapter intro for the whole tab. Surfaces:
 *  - The scenario count + "what this tab is for" framing
 *  - The single highest-likelihood scenario as a featured callout
 *  - A concrete "if this happens, here's step 1" line
 */
export function PlaybookHero({ contract }: PlaybookHeroProps) {
  const scenarios = contract.intelligence?.contingency_playbook ?? [];
  const top = pickTopScenario(scenarios);
  const totalSteps = scenarios.reduce(
    (acc, s) => acc + (s.response_steps?.length ?? 0),
    0,
  );

  return (
    <section
      className={`relative mx-0 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/60 via-white to-white p-5 shadow-card sm:p-7`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-brand-500"
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge variant="brand" size="md">Playbook</Badge>
        {scenarios.length > 0 && (
          <Badge variant="neutral" size="md">
            {scenarios.length}{" "}
            {scenarios.length === 1 ? "scenario" : "scenarios"} pre-mapped
          </Badge>
        )}
        {totalSteps > 0 && (
          <Badge variant="neutral" size="md">{totalSteps} response steps</Badge>
        )}
      </div>

      <h2 className="font-display text-[28px] font-black leading-tight text-ink sm:text-[32px]">
        When the project goes sideways, here's the move.
      </h2>
      <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
        Pre-mapped responses to the things most likely to bite. Each scenario
        has a trigger you can recognise and a step-by-step response — so you
        don't have to figure it out at 11pm on a Tuesday.
      </p>

      {top && <FeaturedScenario scenario={top} />}

      {!top && (
        <Card className="mt-5 bg-white p-4 ring-s200 shadow-soft">
          <div className="flex items-center gap-2 text-[12.5px] text-ink-soft">
            <Sparkles className="h-4 w-4 flex-none text-success-500" />
            No contingency scenarios in this engagement's intelligence.
            Risk mitigations and the silence-escalation ladder are still
            available below.
          </div>
        </Card>
      )}
    </section>
  );
}

function FeaturedScenario({ scenario }: { scenario: PlaybookScenario }) {
  const likelihood = String(scenario.likelihood).toUpperCase();
  const tone =
    likelihood === "HIGH"
      ? { variant: "danger" as const, label: "Most likely" }
      : likelihood === "MEDIUM"
        ? { variant: "caution" as const, label: "Possible" }
        : { variant: "neutral" as const, label: "Edge case" };
  const firstStep = scenario.response_steps?.[0];

  return (
    <Card className="mt-5 overflow-hidden bg-white p-4 ring-brand-100 shadow-soft sm:p-5">
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-brand-50 text-brand-700"
        >
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={tone.variant} size="sm">
              {tone.label}
            </Badge>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              Highlighted scenario
            </span>
          </div>
          <h3 className="mt-1 font-display text-[18px] font-bold leading-snug text-ink">
            {scenario.scenario}
          </h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
            <span className="font-semibold text-ink-soft">Trigger — </span>
            {scenario.trigger}
          </p>
          {firstStep && (
            <div className="mt-3 rounded-md border border-s200 bg-s100/50 px-3 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                Step 1 of {scenario.response_steps.length}
              </div>
              <p className="mt-0.5 text-[12.5px] leading-snug text-ink">
                {firstStep}
              </p>
            </div>
          )}
          {scenario.financial_impact && (
            <p className="mt-2 text-[11.5px] text-ink-muted">
              <span className="font-semibold text-ink-soft">
                Financial impact —{" "}
              </span>
              {scenario.financial_impact}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function pickTopScenario(
  scenarios: PlaybookScenario[],
): PlaybookScenario | null {
  if (scenarios.length === 0) return null;
  const sorted = [...scenarios].sort(
    (a, b) =>
      (LIKELIHOOD_RANK[String(b.likelihood).toUpperCase()] ?? 0) -
      (LIKELIHOOD_RANK[String(a.likelihood).toUpperCase()] ?? 0),
  );
  return sorted[0]!;
}
