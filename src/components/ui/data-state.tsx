import { type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Loader2,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/** Visual tone for the empty state — dictates icon + colour. */
export type EmptyTone = "neutral" | "positive" | "celebratory";

interface DataStateProps {
  /** True while data is loading. Shows a skeleton block. */
  loading?: boolean;
  /** Truthy = no items. Pass a string for the message; ReactNode for custom content. */
  empty?: ReactNode | false | null;
  /** Optional CTA shown next to the empty message. */
  emptyAction?: { label: string; onClick: () => void };
  /**
   * Tone for the empty-state visual:
   *  - `neutral` (default) — generic "nothing here yet" inbox icon
   *  - `positive` — green checkmark, used for "no flags / clean / on track" empties
   *  - `celebratory` — sparkles, used for "engagement closed / nothing left to chase"
   */
  emptyTone?: EmptyTone;
  /** Truthy = error. Pass an Error or string. */
  error?: Error | string | null;
  /** Optional retry handler shown alongside an error. */
  onRetry?: () => void;
  /** Compact = smaller skeleton, used inside Cards. */
  compact?: boolean;
  children: ReactNode;
}

/**
 * Wraps any list-style component to render a consistent loading / empty /
 * error state. The four-state contract (loading > error > empty > ready)
 * runs in priority order so callers don't have to ladder them themselves.
 */
export function DataState({
  loading,
  empty,
  emptyAction,
  emptyTone = "neutral",
  error,
  onRetry,
  compact = false,
  children,
}: DataStateProps) {
  if (loading) return <SkeletonBlock compact={compact} />;
  if (error) return <ErrorBlock error={error} onRetry={onRetry} />;
  if (empty)
    return (
      <EmptyBlock action={emptyAction} tone={emptyTone}>
        {empty}
      </EmptyBlock>
    );
  return <>{children}</>;
}

function SkeletonBlock({ compact }: { compact: boolean }) {
  if (compact) {
    return (
      <div className="space-y-2">
        <div className="h-9 animate-pulse rounded-lg bg-s100" />
        <div className="h-9 animate-pulse rounded-lg bg-s100/80" />
        <div className="h-9 animate-pulse rounded-lg bg-s100/60" />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-faint motion-reduce:animate-none" />
        <span className="text-[11px] uppercase tracking-wider text-ink-faint">Loading</span>
      </div>
      <div className="h-12 animate-pulse rounded-xl bg-s100" />
      <div className="h-12 animate-pulse rounded-xl bg-s100/70" />
      <div className="h-12 animate-pulse rounded-xl bg-s100/50" />
    </div>
  );
}

function EmptyBlock({
  children,
  action,
  tone,
}: {
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  tone: EmptyTone;
}) {
  if (typeof children === "string") {
    const { Icon, iconClass, ringClass, bgClass } = toneStyles(tone);
    return (
      <Card className={`p-8 shadow-none text-center ring-dashed ${ringClass} ${bgClass}`}>
        <Icon className={`mx-auto mb-3 h-6 w-6 ${iconClass}`} />
        <p className="text-[13.5px] text-ink-soft">{children}</p>
        {action && (
          <Button
            size="sm"
            variant="outline"
            onClick={action.onClick}
            className="mt-4"
          >
            {action.label}
          </Button>
        )}
      </Card>
    );
  }
  return <>{children}</>;
}

function toneStyles(tone: EmptyTone): {
  Icon: LucideIcon;
  iconClass: string;
  ringClass: string;
  bgClass: string;
} {
  switch (tone) {
    case "positive":
      return {
        Icon: CheckCircle2,
        iconClass: "text-success-500",
        ringClass: "ring-success-100",
        bgClass: "bg-success-50/40",
      };
    case "celebratory":
      return {
        Icon: Sparkles,
        iconClass: "text-brand-500",
        ringClass: "ring-brand-100",
        bgClass: "bg-brand-50/40",
      };
    default:
      return {
        Icon: Inbox,
        iconClass: "text-ink-faint",
        ringClass: "ring-s300",
        bgClass: "bg-white/60",
      };
  }
}

function ErrorBlock({
  error,
  onRetry,
}: {
  error: Error | string;
  onRetry?: () => void;
}) {
  const message = typeof error === "string" ? error : error.message;
  return (
    <Card className="bg-danger-50/40 p-5 ring-danger-100 shadow-soft">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-4 w-4 flex-none text-danger-500" />
        <div className="flex-1">
          <div className="text-[12px] font-bold uppercase tracking-wider text-danger-500">
            Couldn't load
          </div>
          <p className="mt-1 text-[13px] text-ink-soft">{message}</p>
          {onRetry && (
            <Button size="sm" variant="outline" onClick={onRetry} className="mt-3">
              Try again
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
