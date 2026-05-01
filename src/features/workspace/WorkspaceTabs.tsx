import { lazy, Suspense, useEffect, useState } from "react";
import type { Contract } from "@/types/contract";
import type { TabId } from "@/features/workspace/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkspaceToolbar } from "@/features/workspace/WorkspaceToolbar";
import { deriveTabCounts, type TabCounts } from "@/features/workspace/tab-counts";
import { subscribe as subscribePayments } from "@/lib/api/payments";
import {
  Bolt,
  CalendarRange,
  ShieldAlert,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

/* ── lazy tab modules — each becomes its own chunk ───────────── */

const PlanTab = lazy(() => import("@/features/workspace/tabs/PlanTab"));
const ChartTab = lazy(() => import("@/features/workspace/tabs/ChartTab"));
const PlaybookTab = lazy(() => import("@/features/workspace/tabs/PlaybookTab"));
const ContractTab = lazy(() => import("@/features/workspace/tabs/ContractTab"));

interface WorkspaceTabsProps {
  contract: Contract;
  active: TabId;
  onActiveChange: (next: TabId) => void;
}

export function WorkspaceTabs({ contract, active, onActiveChange }: WorkspaceTabsProps) {
  // Counts power the small dot/number badges next to each tab label.
  // We recompute when the payment-paid set changes so "overdue" stays accurate.
  const [counts, setCounts] = useState<TabCounts>(() => deriveTabCounts(contract));
  useEffect(() => {
    const recompute = () => setCounts(deriveTabCounts(contract));
    recompute();
    return subscribePayments(recompute);
  }, [contract]);

  return (
    <Tabs
      value={active}
      onValueChange={(v) => onActiveChange(v as TabId)}
      className="w-full"
    >
      <div className="flex items-center justify-between gap-3 border-b border-s200">
        <TabsList className="h-auto justify-start gap-2 rounded-none border-0 bg-transparent p-0">
          <TabTrigger
            value="plan"
            label="Now"
            shortcut="1"
            Icon={Bolt}
            iconTone="brand"
            badge={
              counts.plan.overdue > 0
                ? { tone: "danger", text: String(counts.plan.overdue) }
                : counts.plan.today > 0
                  ? { tone: "caution", text: String(counts.plan.today) }
                  : undefined
            }
          />
          <TabTrigger
            value="chart"
            label="Timeline"
            shortcut="2"
            Icon={CalendarRange}
            iconTone="caution"
            badge={
              counts.chart.overdue > 0
                ? { tone: "danger", text: String(counts.chart.overdue) }
                : undefined
            }
          />
          <TabTrigger
            value="playbook"
            label="Playbook"
            shortcut="3"
            Icon={ShieldAlert}
            iconTone="brand"
            badge={
              counts.playbook.high > 0
                ? { tone: "neutral", text: String(counts.playbook.high) }
                : undefined
            }
          />
          <TabTrigger
            value="contract"
            label="Reference"
            shortcut="4"
            Icon={ScrollText}
            iconTone="neutral"
          />
        </TabsList>
        <WorkspaceToolbar />
      </div>

      <TabsContent value="plan" className="mt-6">
        <Suspense fallback={<TabSkeleton />}>
          <PlanTab contract={contract} onNavigate={onActiveChange} />
        </Suspense>
      </TabsContent>
      <TabsContent value="chart" className="mt-6">
        <Suspense fallback={<TabSkeleton />}>
          <ChartTab contract={contract} onNavigate={onActiveChange} />
        </Suspense>
      </TabsContent>
      <TabsContent value="playbook" className="mt-6">
        <Suspense fallback={<TabSkeleton />}>
          <PlaybookTab contract={contract} />
        </Suspense>
      </TabsContent>
      <TabsContent value="contract" className="mt-6">
        <Suspense fallback={<TabSkeleton />}>
          <ContractTab contract={contract} />
        </Suspense>
      </TabsContent>
    </Tabs>
  );
}

interface TabBadge {
  tone: "danger" | "caution" | "neutral";
  text: string;
}

type IconTone = "brand" | "caution" | "neutral";

function TabTrigger({
  value,
  label,
  shortcut,
  badge,
  Icon,
  iconTone,
}: {
  value: TabId;
  label: string;
  shortcut: string;
  badge?: TabBadge;
  Icon?: LucideIcon;
  iconTone?: IconTone;
}) {
  const badgeClass =
    badge?.tone === "danger"
      ? "bg-danger-500 text-white"
      : badge?.tone === "caution"
        ? "bg-caution-500 text-white"
        : "bg-s200 text-ink-soft";
  // Two-tone icon treatment: a tinted square holds the Lucide stroke icon.
  // The square's bg + the icon stroke create the illusion of a custom branded
  // glyph without shipping new SVGs.
  const iconWrapClass =
    iconTone === "brand"
      ? "bg-brand-50 text-brand-700 group-data-[state=active]/tab-trigger:bg-brand-100"
      : iconTone === "caution"
        ? "bg-caution-50 text-caution-700 group-data-[state=active]/tab-trigger:bg-caution-100"
        : "bg-s100 text-ink-soft group-data-[state=active]/tab-trigger:bg-s200";
  return (
    <TabsTrigger
      value={value}
      className="group/tab-trigger relative inline-flex items-center gap-1.5 rounded-none border-0 bg-transparent px-3 pb-3 pt-2.5 text-[13px] font-semibold text-ink-muted shadow-none transition-colors data-[state=active]:bg-transparent data-[state=active]:text-ink data-[state=active]:font-bold data-[state=active]:shadow-[inset_0_-3px_0_var(--color-brand-500)] hover:text-ink"
    >
      {Icon && (
        <span
          aria-hidden="true"
          className={`flex h-5 w-5 flex-none items-center justify-center rounded-md transition-colors ${iconWrapClass}`}
        >
          <Icon className="h-3 w-3" strokeWidth={2.5} />
        </span>
      )}
      <span>{label}</span>
      {badge && (
        <span
          key={badge.text + badge.tone}
          aria-label={`${badge.text} ${badge.tone === "danger" ? "overdue" : badge.tone === "caution" ? "due" : "noted"} item${badge.text === "1" ? "" : "s"}`}
          className={`ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:fade-in-0 motion-safe:duration-200 ${badgeClass}`}
        >
          {badge.text}
        </span>
      )}
      <kbd className="ml-1 rounded border border-s200 bg-s100 px-1 py-px font-mono text-[9.5px] font-medium text-ink-faint">
        {shortcut}
      </kbd>
    </TabsTrigger>
  );
}

function TabSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-6 w-48 animate-pulse rounded bg-s100" />
      <div className="h-32 animate-pulse rounded-xl bg-s100/60" />
      <div className="h-24 animate-pulse rounded-xl bg-s100/60" />
    </div>
  );
}
