import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataState } from "@/components/ui/data-state";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Bell, Trash2 } from "lucide-react";
import {
  clearActivity,
  listActivity,
  subscribe,
  unreadCount,
  type ActivityEntry,
  type ActivityKind,
} from "@/lib/api/activity";

interface NotificationCenterProps {
  contractId: string | null;
}

const STORAGE_KEY = "fivani-activity-last-seen";

type Category = "events" | "system";

/** Categorize an activity kind so the panel can split signal from noise. */
function categoryOf(kind: ActivityKind): Category {
  // System = Fivani-internal events (tour completion, etc.). Everything else
  // is a real user/engagement event the user will care about.
  if (kind === "tour.completed") return "system";
  return "events";
}

export function NotificationCenter({ contractId }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<ActivityEntry[]>(() => listActivity(contractId));
  const [lastSeen, setLastSeen] = useState<number>(() => readLastSeen());
  const [tab, setTab] = useState<Category>("events");

  // Subscribe to activity log mutations
  useEffect(() => {
    const refresh = () => setEntries(listActivity(contractId));
    refresh();
    return subscribe(refresh);
  }, [contractId]);

  // When the user opens the sheet, mark current time as last-seen
  useEffect(() => {
    if (open) {
      const now = Date.now();
      writeLastSeen(now);
      setLastSeen(now);
    }
  }, [open]);

  const unread = unreadCount(lastSeen);
  const eventsCount = entries.filter((e) => categoryOf(e.kind) === "events").length;
  const systemCount = entries.filter((e) => categoryOf(e.kind) === "system").length;
  const visible = entries.filter((e) => categoryOf(e.kind) === tab);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={
            unread > 0
              ? `Notifications (${unread} unread)`
              : "Notifications"
          }
          className="relative flex h-9 w-9 items-center justify-center rounded-[9px] text-ink-muted transition-colors hover:bg-s100 hover:text-ink"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span
              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full border-2 border-white bg-danger-500 px-1 font-mono text-[9px] font-bold text-white"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="font-display text-xl">Activity</SheetTitle>
            {entries.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (confirm("Clear all activity history?")) clearActivity();
                }}
                className="gap-1 text-[11px]"
              >
                <Trash2 className="h-3 w-3" /> Clear
              </Button>
            )}
          </div>
          <SheetDescription>
            What changed in this engagement, newest first. Toasts pile up here
            so you have a paper trail.
          </SheetDescription>
        </SheetHeader>

        {/* Category tabs — Events (real engagement actions) vs System (tour
            completion, internal). Counts come from the unfiltered list. */}
        <div
          role="tablist"
          aria-label="Activity category"
          className="mt-5 inline-flex rounded-lg border border-s200 bg-white p-0.5 shadow-soft"
        >
          <CategoryTab
            label="Events"
            count={eventsCount}
            active={tab === "events"}
            onClick={() => setTab("events")}
          />
          <CategoryTab
            label="System"
            count={systemCount}
            active={tab === "system"}
            onClick={() => setTab("system")}
          />
        </div>

        <div className="mt-3">
          <DataState
            empty={
              visible.length === 0 ? (
                <Card className="bg-white p-6 ring-s200 shadow-soft text-center text-[13px] text-ink-muted">
                  <Bell className="mx-auto mb-2 h-6 w-6 text-ink-faint" />
                  {tab === "events"
                    ? "No engagement events yet. Mark a payment paid, send a template, or connect an integration — it'll show up here."
                    : "No system events. Tour and welcome activity will land here."}
                </Card>
              ) : null
            }
          >
            <ol className="space-y-2">
              {visible.map((e) => (
                <ActivityRow key={e.id} entry={e} />
              ))}
            </ol>
          </DataState>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function CategoryTab({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
        active
          ? "bg-brand-50 text-brand-700"
          : "text-ink-muted hover:bg-s100 hover:text-ink"
      }`}
    >
      {label}
      <span className={`rounded-full px-1.5 py-px text-[10px] font-bold ${active ? "bg-white" : "bg-s100"}`}>
        {count}
      </span>
    </button>
  );
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const tone = toneFor(entry.kind);
  const fullStamp = new Date(entry.at).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <li>
      <Card className="bg-white p-3 ring-s200 shadow-soft">
        <div className="flex items-start gap-3">
          <span className={`mt-1 h-2 w-2 flex-none rounded-full ${tone.dot}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <Badge variant={tone.variant} size="sm">{tone.label}</Badge>
              <Tooltip>
                <TooltipTrigger asChild>
                  <time
                    dateTime={entry.at}
                    className="cursor-help text-[10.5px] text-ink-faint underline-offset-2 hover:underline"
                  >
                    {timeAgo(entry.at)}
                  </time>
                </TooltipTrigger>
                <TooltipContent className="text-[11px]">
                  {fullStamp}
                </TooltipContent>
              </Tooltip>
            </div>
            <div className="mt-1 text-[12.5px] font-semibold leading-snug text-ink">
              {entry.message}
            </div>
            {entry.detail && (
              <div className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">
                {entry.detail}
              </div>
            )}
          </div>
        </div>
      </Card>
    </li>
  );
}

function toneFor(kind: ActivityKind): {
  label: string;
  variant: "success" | "caution" | "brand" | "danger" | "neutral";
  dot: string;
} {
  switch (kind) {
    case "payment.paid":
      return { label: "Payment", variant: "success", dot: "bg-success-500" };
    case "payment.unpaid":
      return { label: "Payment", variant: "caution", dot: "bg-caution-500" };
    case "payment.reminder.sent":
      return { label: "Reminder", variant: "brand", dot: "bg-brand-500" };
    case "integration.connected":
      return { label: "Integration", variant: "success", dot: "bg-success-500" };
    case "integration.disconnected":
      return { label: "Integration", variant: "neutral", dot: "bg-ink-faint" };
    case "engagement.uploaded":
      return { label: "Engagement", variant: "brand", dot: "bg-brand-500" };
    case "deliverable.signoff.sent":
      return { label: "Sign-off", variant: "brand", dot: "bg-brand-500" };
    case "criteria.added":
    case "criteria.updated":
    case "criteria.removed":
      return { label: "Criteria", variant: "caution", dot: "bg-caution-500" };
    case "template.copied":
    case "template.sent":
      return { label: "Template", variant: "brand", dot: "bg-brand-500" };
    case "tour.completed":
      return { label: "Welcome", variant: "neutral", dot: "bg-ink-faint" };
    default:
      return { label: "Event", variant: "neutral", dot: "bg-ink-faint" };
  }
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const seconds = Math.max(1, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

function readLastSeen(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? Number(raw) : 0;
  } catch {
    return 0;
  }
}

function writeLastSeen(ts: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(ts));
  } catch {
    /* */
  }
}
