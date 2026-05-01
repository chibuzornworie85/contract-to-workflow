import type { Clause } from "@/types/contract";
import { deriveClauseOk } from "@/lib/derive";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DataState } from "@/components/ui/data-state";
import { Quote } from "lucide-react";

interface ClausesGridProps {
  clauses: Clause[];
}

export function ClausesGrid({ clauses }: ClausesGridProps) {
  return (
    <section className="space-y-4">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Clauses
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          All {clauses.length} extracted clauses
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          The OK / Review tag is derived from the implications text. Hover the
          quote icon to see the source excerpt.
        </p>
      </header>

      <DataState
        empty={
          clauses.length === 0
            ? "No clauses came back from the engine for this contract. Re-run analysis or check the source document."
            : null
        }
      >
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {clauses.map((c, i) => (
            <ClauseCard key={`${c.type}-${i}`} clause={c} />
          ))}
        </div>
      </DataState>
    </section>
  );
}

function ClauseCard({ clause }: { clause: Clause }) {
  const ok = deriveClauseOk(clause.implications);
  return (
    <Card className="bg-s100 px-4 py-3.5 ring-s200">
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h5 className="text-[13px] font-bold text-ink">{clause.title}</h5>
          {clause.source_excerpt && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="View source excerpt"
                  className="rounded p-0.5 text-ink-faint transition-colors hover:bg-s200 hover:text-ink-soft"
                >
                  <Quote className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-sm whitespace-normal text-[12px] leading-relaxed">
                {clause.source_excerpt}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <Badge variant={ok ? "success" : "caution"} size="sm">
          {ok ? "OK" : "Review"}
        </Badge>
      </div>
      <p className="mb-1 text-[12px] leading-relaxed text-ink-soft">
        {clause.content}
      </p>
      <div className="text-[11.5px] leading-snug text-ink-muted">
        <b className="font-semibold text-ink-soft">Implication —</b>{" "}
        {clause.implications}
      </div>
    </Card>
  );
}

