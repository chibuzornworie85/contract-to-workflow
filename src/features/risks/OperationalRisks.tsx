import type { Bottleneck, EarlyWarningIndicator } from "@/types/contract";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataState } from "@/components/ui/data-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AlertTriangle, ChevronRight, Eye } from "lucide-react";

interface OperationalRisksProps {
  bottlenecks: Bottleneck[];
  earlyWarnings: EarlyWarningIndicator[];
}

export function OperationalRisks({ bottlenecks, earlyWarnings }: OperationalRisksProps) {
  return (
    <section className="space-y-4">
      <header>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Operational risks
        </div>
        <h3 className="font-display text-2xl font-bold text-ink">
          What slows execution down
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] text-ink-soft">
          {bottlenecks.length} process bottleneck
          {bottlenecks.length === 1 ? "" : "s"} and {earlyWarnings.length}{" "}
          early-warning signal{earlyWarnings.length === 1 ? "" : "s"}. Tap any
          row for the full description and recommended action.
        </p>
      </header>

      <DataState
        emptyTone="positive"
        empty={
          bottlenecks.length === 0 && earlyWarnings.length === 0
            ? "Clean engagement — no operational risks surfaced. Stay close to the milestones and you'll be fine."
            : null
        }
      >
        {bottlenecks.length > 0 && (
          <RiskGroup heading="Bottlenecks" tone="caution">
            {bottlenecks.map((b, i) => (
              <BottleneckRow key={i} bottleneck={b} isLast={i === bottlenecks.length - 1} />
            ))}
          </RiskGroup>
        )}

        {earlyWarnings.length > 0 && (
          <RiskGroup heading="Watch signals" tone="brand">
            {earlyWarnings.map((w, i) => (
              <WarningRow key={i} warning={w} isLast={i === earlyWarnings.length - 1} />
            ))}
          </RiskGroup>
        )}
      </DataState>
    </section>
  );
}

function RiskGroup({
  heading,
  tone: _tone,
  children,
}: {
  heading: string;
  tone: "brand" | "caution";
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
        {heading}
      </div>
      <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
        <ul>{children}</ul>
      </Card>
    </div>
  );
}

function BottleneckRow({ bottleneck, isLast }: { bottleneck: Bottleneck; isLast: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className="cursor-pointer">
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            <AlertTriangle className="h-4 w-4 flex-none text-caution-500" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">
                {bottleneck.location}
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {bottleneck.description}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2"><Badge variant="caution" size="sm">Bottleneck</Badge></div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {bottleneck.location}
          </SheetTitle>
          <SheetDescription className="text-left">
            {bottleneck.description}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <DetailBlock label="Impact" body={bottleneck.impact} />
          {bottleneck.trigger_signal && (
            <DetailBlock label="Trigger signal" body={bottleneck.trigger_signal} />
          )}
          {bottleneck.mitigation && (
            <DetailBlock label="Mitigation" body={bottleneck.mitigation} tone="success" />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function WarningRow({ warning, isLast }: { warning: EarlyWarningIndicator; isLast: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <li className="cursor-pointer">
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-s100/60 ${
              isLast ? "" : "border-b border-s100"
            }`}
          >
            <Eye className="h-4 w-4 flex-none text-brand-500" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink">{warning.signal}</div>
              <div className="truncate text-[11px] text-ink-muted">
                {warning.what_it_means}
              </div>
            </div>
            <ChevronRight className="h-3.5 w-3.5 flex-none text-ink-faint" />
          </button>
        </li>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="mb-2"><Badge variant="brand" size="sm">Watch signal</Badge></div>
          <SheetTitle className="font-display text-xl leading-tight text-left">
            {warning.signal}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <DetailBlock label="What it means" body={warning.what_it_means} />
          <DetailBlock label="Recommended action" body={warning.recommended_action} tone="success" />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DetailBlock({
  label,
  body,
  tone = "neutral",
}: {
  label: string;
  body: string;
  tone?: "neutral" | "success";
}) {
  const cls =
    tone === "success"
      ? "border-success-100 bg-success-50"
      : "border-s100 bg-s100/60";
  const labelCls = tone === "success" ? "text-success-500" : "text-ink-muted";
  return (
    <div className={`rounded-md border ${cls} p-3`}>
      <div className={`text-[10px] font-bold uppercase tracking-[0.16em] ${labelCls}`}>
        {label}
      </div>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{body}</p>
    </div>
  );
}
