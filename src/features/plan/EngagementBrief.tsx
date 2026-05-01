import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, FileText } from "lucide-react";

interface EngagementBriefProps {
  summary: string;
}

/**
 * Engine's narrative read on the engagement (`intelligence.executive_summary`).
 * Defaults to a one-line preview that expands inline. Sits at the very top of
 * the Now tab as a plain-language frame for everything below.
 */
export function EngagementBrief({ summary }: EngagementBriefProps) {
  const [expanded, setExpanded] = useState(false);
  // Heuristic preview — first sentence, capped at ~140 chars
  const preview = (() => {
    const firstSentence = summary.match(/^[^.!?]+[.!?]/)?.[0] ?? summary;
    if (firstSentence.length <= 160) return firstSentence;
    return firstSentence.slice(0, 140).trimEnd() + "…";
  })();

  return (
    <Card className="bg-white p-4 ring-s200 shadow-soft">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-start gap-3 text-left"
      >
        <div className="flex h-8 w-8 flex-none items-center justify-center rounded-md bg-brand-50 text-brand-700">
          <FileText className="h-3.5 w-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2">
            <Badge variant="brand" size="sm">Engine brief</Badge>
            <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
              {expanded ? "click to collapse" : "click to expand"}
            </span>
          </div>
          <p className={`text-[13px] leading-relaxed text-ink-soft ${expanded ? "" : ""}`}>
            {expanded ? summary : preview}
          </p>
        </div>
        <ChevronDown
          className={`h-4 w-4 flex-none text-ink-faint transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>
    </Card>
  );
}
