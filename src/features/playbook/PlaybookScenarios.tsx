import type { PlaybookScenario } from "@/types/contract";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ChevronRight } from "lucide-react";

interface PlaybookScenariosProps {
  scenarios: PlaybookScenario[];
}

export function PlaybookScenarios({ scenarios }: PlaybookScenariosProps) {
  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Scenarios
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          What to do when things slip
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          {scenarios.length} contingency scenario
          {scenarios.length === 1 ? "" : "s"} from the engine. Tap a card to
          see the trigger, response steps, and projected financial impact.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {scenarios.map((s, i) => (
          <ScenarioCard key={i} scenario={s} />
        ))}
      </div>
    </section>
  );
}

function ScenarioCard({ scenario }: { scenario: PlaybookScenario }) {
  const variant =
    scenario.likelihood === "HIGH"
      ? "danger"
      : scenario.likelihood === "MEDIUM"
        ? "caution"
        : "neutral";

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className="group/scenario w-full text-left"
        >
          <Card className="bg-white p-4 ring-s200 shadow-soft transition-all hover:ring-brand-500">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Badge variant={variant} size="sm">
                {scenario.likelihood}
              </Badge>
              <ChevronRight className="h-3.5 w-3.5 text-ink-faint transition-colors group-hover/scenario:text-ink-soft" />
            </div>
            <h5 className="text-[13.5px] font-semibold leading-snug text-ink">
              {scenario.scenario}
            </h5>
            <div className="mt-2 flex items-center gap-3 text-[10.5px] uppercase tracking-wider text-ink-muted">
              <span>{scenario.response_steps.length} steps</span>
              {scenario.financial_impact && <span>· financial impact</span>}
            </div>
          </Card>
        </button>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant={variant} size="sm">Likelihood: {scenario.likelihood}</Badge>
            <Badge variant="neutral" size="sm">{scenario.response_steps.length} steps</Badge>
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {scenario.scenario}
          </SheetTitle>
          <SheetDescription className="text-left">
            Trigger, response steps, and projected impact for this scenario.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          <div className="rounded-md border border-s100 bg-s100/60 p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              Trigger
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              {scenario.trigger}
            </p>
          </div>

          <div>
            <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              Response steps
            </div>
            <ol className="space-y-2">
              {scenario.response_steps.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                  <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-brand-500 text-[10px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {scenario.financial_impact && (
            <div className="rounded-md border border-caution-100 bg-caution-50 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-caution-700">
                Financial impact
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                {scenario.financial_impact}
              </p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
