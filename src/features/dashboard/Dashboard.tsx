import { useEffect, useState } from "react";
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
import { DataState } from "@/components/ui/data-state";
import {
  listEngagements,
  loadContract,
  type EngagementSummary,
} from "@/lib/api/contracts";
import { listPaidIds } from "@/lib/api/payments";
import { deriveEngagementPhase, PHASE_LABEL, PHASE_STATUS, STATUS } from "@/lib/status";
import { formatMoney } from "@/lib/format";
import type { Contract, Milestone } from "@/types/contract";

interface DashboardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (id: string) => void;
}

interface AggregateRow {
  summary: EngagementSummary;
  contract: Contract;
  totalValue: number;
  paid: number;
  outstanding: number;
  currency: string;
  phase: ReturnType<typeof deriveEngagementPhase>;
}

/**
 * Cross-engagement view. Aggregates totals across every engagement loaded
 * from the manifest + uploads. Click a row to jump into that engagement.
 */
export function Dashboard({ open, onOpenChange, onSelect }: DashboardProps) {
  const [rows, setRows] = useState<AggregateRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const summaries = await listEngagements();
        const built: AggregateRow[] = [];
        for (const s of summaries) {
          try {
            const contract = await loadContract(s.id);
            const fin = contract.extraction.financial;
            const paid = fin.payment_schedule.reduce(
              (acc, e) =>
                acc + (listPaidIds(contract.contract_id).includes(e.id) ? e.amount_numeric : 0),
              0,
            );
            const totalValue = fin.total_value ?? 0;
            const timeline = contract.extraction.timeline as
              | { milestones?: Milestone[]; start_date?: string }
              | undefined;
            const delivery = timeline?.milestones?.find((m) => m.type === "delivery");
            const phase = deriveEngagementPhase({
              totalValue,
              paidAmount: paid,
              deliveryDate: delivery?.date ?? null,
              startDate: timeline?.start_date ?? null,
            });
            built.push({
              summary: s,
              contract,
              totalValue,
              paid,
              outstanding: Math.max(0, totalValue - paid),
              currency: fin.currency,
              phase,
            });
          } catch {
            /* skip engagements that fail to load */
          }
        }
        if (!cancelled) setRows(built);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Group totals by currency so we never sum apples and oranges (e.g. NGN + USD).
  // The Dashboard now renders one row of stats per currency bucket.
  type CurrencyTotals = { outstanding: number; paid: number; value: number };
  const totalsByCurrency = rows.reduce<Record<string, CurrencyTotals>>((acc, r) => {
    const slot = (acc[r.currency] ??= { outstanding: 0, paid: 0, value: 0 });
    slot.outstanding += r.outstanding;
    slot.paid += r.paid;
    slot.value += r.totalValue;
    return acc;
  }, {});
  // Stable order: render by descending engagement count then currency code.
  const currencies = Object.keys(totalsByCurrency).sort((a, b) => {
    const aCount = rows.filter((r) => r.currency === a).length;
    const bCount = rows.filter((r) => r.currency === b).length;
    if (aCount !== bCount) return bCount - aCount;
    return a.localeCompare(b);
  });

  const phaseCounts = rows.reduce(
    (acc, r) => {
      acc[r.phase] = (acc[r.phase] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <SheetTitle className="font-display text-xl">Dashboard</SheetTitle>
          <SheetDescription>
            Cross-engagement overview. Aggregated from the manifest and any
            uploads in this browser.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6">
          <DataState
            loading={loading}
            empty={
              !loading && rows.length === 0
                ? "No engagements loaded. Drop in an engine-output JSON via the + button in the sidebar."
                : null
            }
          >
            {/* Body rendered below this DataState; we just use it as a guard */}
            {rows.length > 0 ? <span /> : null}
          </DataState>
        </div>

        {!loading && rows.length > 0 && (
          <>
            <div className="mt-5 space-y-3">
              {currencies.map((cur) => {
                const t = totalsByCurrency[cur]!;
                const count = rows.filter((r) => r.currency === cur).length;
                return (
                  <div key={cur} className="grid grid-cols-3 gap-3">
                    <Stat
                      label={`Outstanding · ${cur}`}
                      value={formatMoney(t.outstanding, cur)}
                      tone={t.outstanding > 0 ? "caution" : "success"}
                    />
                    <Stat
                      label={`Received · ${cur}`}
                      value={formatMoney(t.paid, cur)}
                      tone="success"
                    />
                    <Stat
                      label={`Engagements · ${cur}`}
                      value={String(count)}
                    />
                  </div>
                );
              })}
              {currencies.length > 1 && (
                <p className="text-[11px] text-ink-muted">
                  Totals shown per currency — Fivani never adds different currencies.
                </p>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(phaseCounts).map(([phase, n]) => {
                const p = phase as keyof typeof PHASE_LABEL;
                return (
                  <Badge key={phase} variant={STATUS[PHASE_STATUS[p]].variant} size="sm">
                    {PHASE_LABEL[p]} · {n}
                  </Badge>
                );
              })}
            </div>

            <div className="mt-5">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
                Engagements
              </div>
              <Card className="overflow-hidden bg-white p-0 ring-s200 shadow-soft">
                <ul>
                  {rows.map((r, i) => (
                    <li
                      key={r.contract.contract_id}
                      className={i > 0 ? "border-t border-s100" : ""}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(r.contract.contract_id);
                          onOpenChange(false);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-s100/60"
                      >
                        <span
                          className={`h-2 w-2 flex-none rounded-full ${
                            STATUS[PHASE_STATUS[r.phase]].dotClass
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-semibold text-ink">
                            {r.summary.label}
                          </div>
                          <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                            {PHASE_LABEL[r.phase]} ·{" "}
                            {formatMoney(r.outstanding, r.currency)} outstanding
                          </div>
                        </div>
                        <Badge
                          variant={STATUS[PHASE_STATUS[r.phase]].variant}
                          size="sm"
                        >
                          {formatMoney(r.totalValue, r.currency)}
                        </Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </>
        )}

        <div className="mt-5 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "success" | "caution";
}) {
  const numColor =
    tone === "caution"
      ? "text-caution-700"
      : tone === "success"
        ? "text-success-500"
        : "text-ink";
  return (
    <Card className="bg-white p-3 ring-s200 shadow-soft">
      <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
        {label}
      </dt>
      <dd className={`mt-1 font-display text-xl font-bold ${numColor}`}>{value}</dd>
    </Card>
  );
}

export default Dashboard;
