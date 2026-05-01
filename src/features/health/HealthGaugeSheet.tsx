import type { Contract, ProposedChange, Risk } from "@/types/contract";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight, AlertTriangle, ListChecks } from "lucide-react";
import type { TabId } from "@/features/workspace/types";
import {
  buildScoreDetail,
  toneForScore,
  verdictForScore,
  type ScoreKey,
} from "@/features/health/health-detail";

interface HealthGaugeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: Contract;
  scoreKey: ScoreKey;
  /** The numeric score for this dimension. */
  value: number;
  /** Optional tab-jump handler so the user can act on findings. */
  onNavigate?: (tab: TabId) => void;
}

/**
 * Drilldown sheet for a single Contract Health gauge. Renders:
 *  - The score with verdict band
 *  - What this dimension measures (plain language)
 *  - The high-severity risks that pulled it down
 *  - The recommendations that would lift it
 *  - Critical flags relevant to this dimension
 *  - A "Open in Reference" CTA to act on the finding
 */
export function HealthGaugeSheet({
  open,
  onOpenChange,
  contract,
  scoreKey,
  value,
  onNavigate,
}: HealthGaugeSheetProps) {
  const detail = buildScoreDetail(contract, scoreKey);
  const tone = toneForScore(value);
  const verdict = verdictForScore(value);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="brand" size="sm">{detail.label}</Badge>
            <Badge variant={verdict.variant} size="sm">{tone.label}</Badge>
          </div>
          <SheetTitle className="font-display text-xl text-left">
            <span className={tone.text}>{value}</span>
            <span className="text-ink-faint"> / 100 · </span>
            <span className="text-ink">{verdict.label}</span>
          </SheetTitle>
          <SheetDescription className="text-left">
            {detail.what_it_measures}
          </SheetDescription>
        </SheetHeader>

        {/* Score bar — visual reinforcement */}
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-s200">
          <div
            className={`h-full transition-all ${tone.bar}`}
            style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          />
        </div>

        {/* What's pulling it down */}
        {detail.contributing_risks.length > 0 && (
          <Section
            label={`What's pulling it down · ${detail.contributing_risks.length}`}
            tone="danger"
            icon={<AlertTriangle className="h-3 w-3" />}
          >
            <ul className="space-y-2">
              {detail.contributing_risks.map((r, i) => (
                <RiskItem key={i} risk={r} />
              ))}
            </ul>
          </Section>
        )}

        {/* Critical flags relevant to this dimension */}
        {detail.flags.length > 0 && (
          <Section
            label={`Engine-flagged blockers · ${detail.flags.length}`}
            tone="danger"
            icon={<AlertTriangle className="h-3 w-3" />}
          >
            <ul className="space-y-2">
              {detail.flags.map((f, i) => (
                <li
                  key={i}
                  className="rounded-md border border-danger-100 bg-danger-50/40 p-3"
                >
                  <div className="flex items-center gap-1.5">
                    <Badge variant="danger" size="sm">{f.severity}</Badge>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      {f.flag}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] text-ink-soft">
                    {f.description}
                  </p>
                  {f.action_required && (
                    <p className="mt-1 text-[11.5px] text-success-500">
                      <span className="font-bold uppercase tracking-wider">
                        Action ·{" "}
                      </span>
                      {f.action_required}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* What would lift it */}
        {detail.improving_recommendations.length > 0 && (
          <Section
            label={`What would lift it · ${detail.improving_recommendations.length}`}
            tone="brand"
            icon={<ListChecks className="h-3 w-3" />}
          >
            <ul className="space-y-2">
              {detail.improving_recommendations.map((r, i) => (
                <RecItem key={i} rec={r} />
              ))}
            </ul>
          </Section>
        )}

        {/* Empty state — score is fine OR no engine signals */}
        {detail.contributing_risks.length === 0 &&
          detail.flags.length === 0 &&
          detail.improving_recommendations.length === 0 && (
            <Card className="mt-5 bg-success-50/40 p-4 ring-success-100 shadow-soft">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-success-500">
                Nothing flagged
              </div>
              <p className="mt-1 text-[12.5px] text-ink-soft">
                {value >= 70
                  ? "This dimension scored well and the engine didn't surface specific issues to act on."
                  : "The engine didn't surface specific risks, recommendations, or flags for this dimension. The score may reflect missing data rather than known issues."}
              </p>
            </Card>
          )}

        {/* Jump-to-tab CTA */}
        {detail.jumpTo && onNavigate && (
          <div className="mt-6 flex justify-end border-t border-s100 pt-4">
            <Button
              onClick={() => {
                onNavigate(detail.jumpTo!.tab);
                onOpenChange(false);
                if (detail.jumpTo!.anchor) {
                  // Defer scroll until the tab content has mounted
                  requestAnimationFrame(() => {
                    document
                      .getElementById(detail.jumpTo!.anchor!)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  });
                }
              }}
              size="sm"
              variant="outline"
              className="gap-1.5"
            >
              {jumpLabel(detail.jumpTo.tab)}
              <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function jumpLabel(tab: TabId): string {
  switch (tab) {
    case "plan":
      return "Open in Now";
    case "chart":
      return "Open in Timeline";
    case "playbook":
      return "Open in Playbook";
    case "contract":
      return "Open in Reference";
  }
}

function Section({
  label,
  tone,
  icon,
  children,
}: {
  label: string;
  tone: "danger" | "brand" | "caution";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "danger"
      ? "text-danger-500"
      : tone === "brand"
        ? "text-brand-700"
        : "text-caution-700";
  return (
    <div className="mt-5">
      <div
        className={`mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] ${toneClass}`}
      >
        {icon} {label}
      </div>
      {children}
    </div>
  );
}

function RiskItem({ risk }: { risk: Risk }) {
  return (
    <li className="rounded-md border border-s100 bg-s100/40 p-3">
      <div className="flex items-center gap-1.5">
        <Badge
          variant={
            risk.severity === "CRITICAL"
              ? "danger"
              : risk.severity === "HIGH"
                ? "danger"
                : risk.severity === "MEDIUM"
                  ? "caution"
                  : "neutral"
          }
          size="sm"
        >
          {risk.severity}
        </Badge>
        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
          {risk.category}
        </span>
      </div>
      <div className="mt-1 text-[13px] font-semibold text-ink">{risk.title}</div>
      <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
        {risk.description}
      </p>
      {risk.potential_impact && (
        <p className="mt-1 text-[11.5px] text-ink-muted">
          <span className="font-semibold text-ink-soft">Impact — </span>
          {risk.potential_impact}
        </p>
      )}
    </li>
  );
}

function RecItem({ rec }: { rec: ProposedChange }) {
  return (
    <li className="rounded-md border border-brand-100 bg-brand-50/40 p-3">
      <div className="flex items-center gap-1.5">
        {rec.priority && (
          <Badge variant="brand" size="sm">
            {rec.priority}
          </Badge>
        )}
        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
          Recommendation
        </span>
      </div>
      <div className="mt-1 text-[13px] font-semibold text-ink">{rec.issue}</div>
      <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
        {rec.proposed_change}
      </p>
      {rec.rationale && (
        <p className="mt-1 text-[11.5px] text-ink-muted">
          <span className="font-semibold text-ink-soft">Why — </span>
          {rec.rationale}
        </p>
      )}
    </li>
  );
}

export default HealthGaugeSheet;
