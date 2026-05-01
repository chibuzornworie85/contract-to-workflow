import type { PhaseIntelligenceEntry } from "@/types/contract";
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
import { ChevronRight, AlertTriangle, ListChecks } from "lucide-react";

interface PhaseIntelligenceProps {
  phases: PhaseIntelligenceEntry[];
}

export function PhaseIntelligence({ phases }: PhaseIntelligenceProps) {
  if (phases.length === 0) return null;

  return (
    <section className="space-y-3">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Phase intelligence
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          Risks, leverage, and actions per phase
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          The engine's read on each phase — what to do, what to watch for, and
          where you stand on payment + leverage. Tap any row for the full
          breakdown.
        </p>
      </header>
      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ol>
          {phases.map((p, i) => (
            <PhaseRow
              key={i}
              entry={p}
              index={i + 1}
              isLast={i === phases.length - 1}
            />
          ))}
        </ol>
      </Card>
    </section>
  );
}

function PhaseRow({
  entry,
  index,
  isLast,
}: {
  entry: PhaseIntelligenceEntry;
  index: number;
  isLast: boolean;
}) {
  const leverage = leverageVariant(entry.leverage_position);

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
            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-50 font-mono text-[11px] font-bold text-brand-700">
              {index}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">{entry.phase}</div>
              <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                {entry.week} · {entry.key_risks.length} risk
                {entry.key_risks.length === 1 ? "" : "s"} · {entry.key_actions.length} action
                {entry.key_actions.length === 1 ? "" : "s"}
              </div>
            </div>
            <Badge variant={leverage.variant} size="sm">{leverage.label}</Badge>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="brand" size="sm">Phase {index}</Badge>
            <Badge variant={leverage.variant} size="sm">Leverage: {leverage.label}</Badge>
          </div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {entry.phase}
          </SheetTitle>
          <SheetDescription className="text-left">{entry.week}</SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-4">
          <PaymentStatusBlock body={entry.payment_status} />
          <LeverageBlock body={entry.leverage_position} />

          <DetailList
            label="Key risks"
            icon={<AlertTriangle className="h-3 w-3 text-caution-700" />}
            items={entry.key_risks}
            tone="caution"
          />
          <DetailList
            label="Key actions"
            icon={<ListChecks className="h-3 w-3 text-brand-700" />}
            items={entry.key_actions}
            tone="brand"
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PaymentStatusBlock({ body }: { body: string }) {
  const isMaxExposure = /maximum exposure/i.test(body);
  return (
    <div
      className={`rounded-md border p-3 ${
        isMaxExposure
          ? "border-danger-100 bg-danger-50"
          : "border-s100 bg-s100/60"
      }`}
    >
      <div
        className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
          isMaxExposure ? "text-danger-500" : "text-ink-muted"
        }`}
      >
        Payment status
      </div>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{body}</p>
    </div>
  );
}

function LeverageBlock({ body }: { body: string }) {
  return (
    <div className="rounded-md border border-brand-100 bg-brand-50/60 p-3">
      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
        Leverage position
      </div>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{body}</p>
    </div>
  );
}

function DetailList({
  label,
  icon,
  items,
  tone,
}: {
  label: string;
  icon: React.ReactNode;
  items: string[];
  tone: "caution" | "brand";
}) {
  if (items.length === 0) return null;
  const labelColor = tone === "caution" ? "text-caution-700" : "text-brand-700";
  return (
    <div>
      <div className={`mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] ${labelColor}`}>
        {icon} {label} · {items.length}
      </div>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            <span
              className={`mt-1.5 h-1.5 w-1.5 flex-none rounded-full ${
                tone === "caution" ? "bg-caution-500" : "bg-brand-500"
              }`}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function leverageVariant(position: string): {
  variant: "danger" | "caution" | "brand" | "success" | "neutral";
  label: string;
} {
  const upper = position.toUpperCase();
  if (upper.startsWith("HIGH")) return { variant: "success", label: "HIGH" };
  if (upper.startsWith("MEDIUM-HIGH")) return { variant: "brand", label: "MED-HIGH" };
  if (upper.startsWith("DECLINING")) return { variant: "caution", label: "DECLINING" };
  if (upper.startsWith("MEDIUM")) return { variant: "caution", label: "MEDIUM" };
  if (upper.startsWith("LOW")) return { variant: "danger", label: "LOW" };
  return { variant: "neutral", label: upper.split(/\s+|—/)[0] || "—" };
}
