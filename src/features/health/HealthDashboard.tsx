import { useState } from "react";
import type { Contract, ContractScores, RiskSummary } from "@/types/contract";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChevronRight } from "lucide-react";
import type { TabId } from "@/features/workspace/types";
import HealthGaugeSheet from "@/features/health/HealthGaugeSheet";
import {
  toneForScore,
  verdictForScore,
  type ScoreKey,
} from "@/features/health/health-detail";

interface HealthDashboardProps {
  contract: Contract;
  scores: ContractScores;
  onNavigate?: (tab: TabId) => void;
}

interface GaugeDef {
  key: ScoreKey;
  label: string;
}

const GAUGES: GaugeDef[] = [
  { key: "overall_score", label: "Overall" },
  { key: "risk_score", label: "Risk" },
  { key: "protection_score", label: "Protection" },
  { key: "financial_clarity_score", label: "Financial clarity" },
  { key: "timeline_clarity_score", label: "Timeline clarity" },
  { key: "obligation_clarity_score", label: "Obligation clarity" },
];

/**
 * Diagnostic-grade Contract Health card. Beyond the 6-gauge readout this
 * adds:
 *  - A narrative summary (engine's `intelligence.contract_health.summary`)
 *  - A verdict band derived from `overall_score` (Strong / Solid / etc.)
 *  - A risk snapshot (counts by severity from `analysis.risks.risk_summary`)
 *  - Each gauge is clickable → drilldown sheet showing what drives the score
 *    and which recommendations would lift it.
 */
export function HealthDashboard({
  contract,
  scores,
  onNavigate,
}: HealthDashboardProps) {
  const [openKey, setOpenKey] = useState<ScoreKey | null>(null);
  const verdict = verdictForScore(scores.overall_score);
  const summary = contract.intelligence?.contract_health?.summary;
  const riskSummary = contract.analysis?.risks?.risk_summary;

  return (
    <>
      <Card className="bg-white p-5 ring-s200 shadow-soft">
        {/* ── Hero · summary + verdict ───────────────────────────── */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                Contract health
              </div>
              <Badge variant={verdict.variant} size="sm">
                {verdict.label}
              </Badge>
            </div>
            <h3 className="mt-1 font-display text-[18px] font-bold leading-snug text-ink">
              {summary ?? verdict.subhead}
            </h3>
            {summary && (
              <p className="mt-0.5 text-[12px] text-ink-muted">
                {verdict.subhead}
              </p>
            )}
          </div>
          {scores.scoring_notes && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="rounded border border-s200 bg-s100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted hover:bg-s200"
                >
                  Notes
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-md whitespace-normal text-[12px] leading-relaxed">
                {scores.scoring_notes}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* ── Risk snapshot from analysis.risks.risk_summary ────── */}
        {riskSummary && (
          <RiskSnapshot summary={riskSummary} />
        )}

        {/* ── 6 clickable gauges ─────────────────────────────────── */}
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {GAUGES.map((g) => (
            <Gauge
              key={g.key}
              label={g.label}
              value={scores[g.key] as number}
              onClick={() => setOpenKey(g.key)}
            />
          ))}
        </dl>

        <p className="mt-3 text-[10.5px] text-ink-muted">
          Tap any gauge to see what drives the score and how to lift it.
        </p>
      </Card>

      {openKey && (
        <HealthGaugeSheet
          open={openKey !== null}
          onOpenChange={(o) => !o && setOpenKey(null)}
          contract={contract}
          scoreKey={openKey}
          value={scores[openKey] as number}
          onNavigate={onNavigate}
        />
      )}
    </>
  );
}

function RiskSnapshot({ summary }: { summary: RiskSummary }) {
  const items: { label: string; count: number; tone: "danger" | "caution" | "neutral" | "success" }[] = [
    { label: "Critical", count: summary.critical_risks, tone: "danger" },
    { label: "High", count: summary.high_risks, tone: "danger" },
    { label: "Medium", count: summary.medium_risks, tone: "caution" },
    { label: "Low", count: summary.low_risks, tone: "neutral" },
  ];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-s100 bg-s100/40 px-3 py-2">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {summary.total_risks} risk{summary.total_risks === 1 ? "" : "s"} flagged
      </span>
      <span className="text-ink-faint">·</span>
      {items.map(
        (i) =>
          i.count > 0 && (
            <span
              key={i.label}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                i.tone === "danger"
                  ? "text-danger-500"
                  : i.tone === "caution"
                    ? "text-caution-700"
                    : "text-ink-muted"
              }`}
            >
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  i.tone === "danger"
                    ? "bg-danger-500"
                    : i.tone === "caution"
                      ? "bg-caution-500"
                      : "bg-ink-faint"
                }`}
              />
              {i.count} {i.label.toLowerCase()}
            </span>
          ),
      )}
      <span className="ml-auto text-[10px] uppercase tracking-wider text-ink-muted">
        Overall: {summary.overall_risk_level}
      </span>
    </div>
  );
}

function Gauge({
  label,
  value,
  onClick,
}: {
  label: string;
  value: number;
  onClick: () => void;
}) {
  const tone = toneForScore(value);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} score: ${value} out of 100. Tap to see what drives this score.`}
      className="group/gauge text-left transition-all hover:-translate-y-0.5 active:translate-y-0"
    >
      <div className="rounded-lg border border-transparent p-2 transition-colors group-hover/gauge:border-s200 group-hover/gauge:bg-s100/40">
        <div className="flex items-center justify-between">
          <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
            {label}
          </dt>
          <ChevronRight className="h-3 w-3 text-ink-faint opacity-0 transition-opacity group-hover/gauge:opacity-100" />
        </div>
        <dd className="mt-1 flex items-baseline gap-1">
          <span className={`font-display text-2xl font-bold ${tone.text}`}>
            {value}
          </span>
          <span className="text-[11px] text-ink-faint">/100</span>
        </dd>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-s200">
          <div
            className={`h-full ${tone.bar} transition-all`}
            style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          />
        </div>
      </div>
    </button>
  );
}
