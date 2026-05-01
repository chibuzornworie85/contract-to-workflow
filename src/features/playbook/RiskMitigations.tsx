import type { RiskMitigation } from "@/types/contract";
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
import { ChevronRight, Shield } from "lucide-react";

interface RiskMitigationsProps {
  mitigations: RiskMitigation[];
}

const SEVERITY_ORDER: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export function RiskMitigations({ mitigations }: RiskMitigationsProps) {
  if (mitigations.length === 0) return null;
  const sorted = [...mitigations].sort(
    (a, b) =>
      (SEVERITY_ORDER[a.risk_severity.toUpperCase()] ?? 9) -
      (SEVERITY_ORDER[b.risk_severity.toUpperCase()] ?? 9),
  );
  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Mitigations
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          How to handle each risk
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          {mitigations.length} risks paired with engine-recommended mitigation
          strategies + a fallback if the negotiation fails. Tap any row for the
          full play.
        </p>
      </header>
      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {sorted.map((m, i) => (
            <MitigationRow key={i} mitigation={m} isLast={i === sorted.length - 1} />
          ))}
        </ol>
      </Card>
    </section>
  );
}

function MitigationRow({
  mitigation,
  isLast,
}: {
  mitigation: RiskMitigation;
  isLast: boolean;
}) {
  const variant = severityVariant(mitigation.risk_severity);
  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className="cursor-pointer">
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            <Shield className="h-4 w-4 flex-none text-success-500" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">
                {mitigation.risk_title}
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {mitigation.mitigation_strategy}
              </div>
            </div>
            <Badge variant={variant} size="sm">
              {mitigation.risk_severity}
            </Badge>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant={variant} size="sm">
              {mitigation.risk_severity}
            </Badge>
            <Badge variant="neutral" size="sm" className="gap-1">
              <Shield className="h-3 w-3" /> Mitigation
            </Badge>
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {mitigation.risk_title}
          </SheetTitle>
          <SheetDescription className="text-left">
            Engine-recommended play for handling this risk + a fallback if
            negotiation fails.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <div className="rounded-md border border-success-100 bg-success-50/60 p-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-success-500">
              Mitigation strategy
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              {mitigation.mitigation_strategy}
            </p>
          </div>
          {mitigation.fallback_if_not_negotiated && (
            <div className="rounded-md border border-caution-100 bg-caution-50/60 p-3">
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-caution-700">
                Fallback if not negotiated
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                {mitigation.fallback_if_not_negotiated}
              </p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function severityVariant(s: string): "danger" | "caution" | "brand" | "neutral" {
  const upper = s.toUpperCase();
  if (upper === "CRITICAL") return "danger";
  if (upper === "HIGH") return "caution";
  if (upper === "MEDIUM") return "brand";
  return "neutral";
}
