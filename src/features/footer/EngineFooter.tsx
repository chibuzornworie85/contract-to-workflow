import type { Contract } from "@/types/contract";

interface EngineFooterProps {
  contract: Contract;
}

/**
 * Slim, mono-typeset attribution strip showing the engine version, schema,
 * cost, latency, grounding score, and confidence — the kind of footer
 * a power user expects on an analysis output.
 */
export function EngineFooter({ contract }: EngineFooterProps) {
  const conf = (contract.confidence as
    | { score?: number; breakdown?: Record<string, number> }
    | undefined) ?? {};
  const proc = (contract.processing as
    | { total_duration_ms?: number; cost?: { total_usd?: number }; stage_durations?: Record<string, number> }
    | undefined) ?? {};
  const stageCount = proc.stage_durations
    ? Object.keys(proc.stage_durations).length
    : null;
  const seconds = proc.total_duration_ms
    ? (proc.total_duration_ms / 1000).toFixed(1) + "s"
    : null;
  const cost = proc.cost?.total_usd != null ? `$${proc.cost.total_usd.toFixed(3)}` : null;
  const grounding = conf.breakdown?.grounding;
  const confidence = conf.score;
  const analyzed = contract.analyzed_at ? contract.analyzed_at.replace("T", "T").slice(0, 16) + "Z" : null;

  const parts: (string | null)[] = [
    `engine v${contract.engine_version}`,
    `schema v${contract.schema_version}`,
    analyzed ? `analyzed ${analyzed}` : null,
    stageCount ? `${stageCount} stages` : null,
    seconds,
    cost,
    grounding != null ? `grounding ${grounding}` : null,
    confidence != null ? `confidence ${confidence}` : null,
  ];

  return (
    <div className="rounded-xl border border-s200 bg-white px-5 py-3 text-center font-mono text-[11px] text-ink-muted shadow-soft">
      {parts.filter((p): p is string => Boolean(p)).join(" · ")}
    </div>
  );
}
