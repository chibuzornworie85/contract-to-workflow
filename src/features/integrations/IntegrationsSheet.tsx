import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  INTEGRATIONS,
  connect,
  disconnect,
  listConnections,
  type IntegrationCategory,
  type IntegrationConnection,
  type IntegrationDef,
} from "@/lib/api/integrations";
import { CalendarPlus, Check } from "lucide-react";
import type { NotificationPoint } from "@/types/contract";
import { formatDate } from "@/lib/format";

interface IntegrationsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notificationPoints?: NotificationPoint[];
}

export function IntegrationsSheet({
  open,
  onOpenChange,
  notificationPoints = [],
}: IntegrationsSheetProps) {
  const [connections, setConnections] = useState<IntegrationConnection[]>([]);

  // Refresh state when the Sheet opens (other tabs / sources might have changed it).
  useEffect(() => {
    if (open) setConnections(listConnections());
  }, [open]);

  function refresh() {
    setConnections(listConnections());
  }

  const connectedCount = connections.length;
  const totalCount = INTEGRATIONS.length;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl p-6 overflow-y-auto">
        <SheetHeader className="px-0 text-left">
          <SheetTitle className="font-display text-xl">Integrations</SheetTitle>
          <SheetDescription>
            Connect external services to automate parts of the engagement
            workflow. Connections are stored in your browser — wire to a real
            OAuth backend in production.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-3 flex items-center gap-3 rounded-lg border border-s200 bg-s100/40 px-3 py-2 text-[12px]">
          <span className="font-semibold text-ink">
            {connectedCount} of {totalCount} connected
          </span>
          <div className="flex-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-s200">
              <div
                className="h-full bg-brand-500 transition-all"
                style={{ width: `${(connectedCount / totalCount) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-6">
          {CATEGORY_ORDER.map((cat) => {
            const items = INTEGRATIONS.filter((i) => i.category === cat);
            if (items.length === 0) return null;
            return (
              <CategoryGroup
                key={cat}
                category={cat}
                items={items}
                connections={connections}
                onChanged={refresh}
              />
            );
          })}
        </div>

        {notificationPoints.length > 0 && (
          <AutomationOpportunities
            points={notificationPoints}
            calendarConnected={
              connections.some((c) => c.id === "google-calendar") ||
              connections.some((c) => c.id === "outlook-calendar")
            }
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function AutomationOpportunities({
  points,
  calendarConnected,
}: {
  points: NotificationPoint[];
  calendarConnected: boolean;
}) {
  return (
    <section className="mt-8 border-t border-s200 pt-6">
      <div className="mb-3">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          Automation opportunities
        </div>
        <h4 className="font-display text-base font-semibold text-ink">
          Schedulable events from this engagement
        </h4>
        <p className="mt-1 text-[12px] text-ink-soft">
          The engine identified {points.length} notification point
          {points.length === 1 ? "" : "s"} from the workflow. Connect a
          calendar above to schedule them with one click.
        </p>
      </div>
      <Card className="bg-white p-0 ring-s200 shadow-soft overflow-hidden">
        <ol>
          {points.map((p, i) => (
            <li
              key={i}
              className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-s100" : ""}`}
            >
              <div className="flex h-8 w-8 flex-none items-center justify-center rounded-md bg-brand-50 text-brand-700">
                <CalendarPlus className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-ink">
                  {p.event}
                </div>
                <div className="truncate text-[10.5px] uppercase tracking-wider text-ink-muted">
                  {formatDate(p.date)} · notify {p.notify.join(", ")}
                  {p.basis && ` · ${p.basis}`}
                </div>
              </div>
              <Button
                size="sm"
                variant={calendarConnected ? "default" : "outline"}
                className="text-[11px]"
                disabled={!calendarConnected}
                title={
                  calendarConnected
                    ? "Schedule on your connected calendar"
                    : "Connect a calendar above to enable scheduling"
                }
              >
                {calendarConnected ? "Schedule" : "Connect calendar"}
              </Button>
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}

function CategoryGroup({
  category,
  items,
  connections,
  onChanged,
}: {
  category: IntegrationCategory;
  items: IntegrationDef[];
  connections: IntegrationConnection[];
  onChanged: () => void;
}) {
  const connectedHere = items.filter((i) => connections.some((c) => c.id === i.id)).length;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
          {CATEGORY_LABEL[category]}
        </div>
        <div className="text-[10.5px] text-ink-faint">
          {connectedHere} / {items.length} connected
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((def) => {
          const conn = connections.find((c) => c.id === def.id);
          return <IntegrationCard key={def.id} def={def} connection={conn} onChanged={onChanged} />;
        })}
      </div>
    </div>
  );
}

function IntegrationCard({
  def,
  connection,
  onChanged,
}: {
  def: IntegrationDef;
  connection?: IntegrationConnection;
  onChanged: () => void;
}) {
  const isConnected = !!connection;

  function handleConnect() {
    // Simulated connection: in prod, kick off an OAuth flow and persist
    // the resulting account identifier.
    const account = prompt(
      `Connect ${def.name}\n\nEnter the account / email / handle to connect as:`,
      "",
    );
    if (account === null) return; // user cancelled
    connect(def.id, account || undefined);
    onChanged();
  }

  function handleDisconnect() {
    if (!confirm(`Disconnect ${def.name}?`)) return;
    disconnect(def.id);
    onChanged();
  }

  return (
    <Card
      className={`bg-white p-3 shadow-soft transition-all ${
        isConnected ? "ring-success-100" : "ring-s200"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-9 w-9 flex-none items-center justify-center rounded-lg font-display text-[14px] font-bold text-white shadow-sm"
          style={{ backgroundColor: def.accent }}
          aria-hidden="true"
        >
          {def.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <div className="text-[13px] font-semibold text-ink">{def.name}</div>
            {isConnected && (
              <Badge variant="success" size="sm" className="gap-1 px-1.5">
                <Check className="h-3 w-3" /> Connected
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">
            {def.description}
          </p>
          {connection?.account && (
            <div className="mt-1 truncate font-mono text-[10.5px] text-ink-soft">
              {connection.account}
            </div>
          )}
          {connection?.connectedAt && (
            <div className="text-[10px] text-ink-faint">
              Connected {timeAgo(connection.connectedAt)}
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {def.scopes.map((s) => (
            <span
              key={s}
              className="rounded bg-s100 px-1.5 py-0.5 font-mono text-[9.5px] text-ink-muted"
            >
              {s}
            </span>
          ))}
        </div>
        {isConnected ? (
          <Button
            size="sm"
            variant="outline"
            onClick={handleDisconnect}
            className="text-[11px]"
          >
            Disconnect
          </Button>
        ) : (
          <Button size="sm" onClick={handleConnect} className="text-[11px]">
            Connect
          </Button>
        )}
      </div>
    </Card>
  );
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const seconds = Math.max(1, Math.round((now - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export default IntegrationsSheet;
