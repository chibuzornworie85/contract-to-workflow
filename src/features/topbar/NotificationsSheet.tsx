import type { Contract, Risk } from "@/types/contract";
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
import { Bell } from "lucide-react";
import { formatMoney } from "@/lib/format";

interface NotificationsSheetProps {
  contract: Contract;
}

export function NotificationsSheet({ contract }: NotificationsSheetProps) {
  const financial = contract.extraction.financial;
  const risks: Risk[] = (contract.analysis?.risks?.risks ?? [])
    .filter((r) => r.severity === "CRITICAL" || r.severity === "HIGH")
    .slice(0, 4);

  const hasUnread = risks.length > 0 || financial.total_value != null;

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={hasUnread ? "Notifications (unread)" : "Notifications"}
          className="relative flex h-9 w-9 items-center justify-center rounded-[9px] text-ink-muted transition-colors hover:bg-s100 hover:text-ink"
        >
          <Bell className="h-4 w-4" />
          {hasUnread && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-white bg-danger-500" />
          )}
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md p-6">
        <SheetHeader className="px-0">
          <SheetTitle className="font-display text-xl">Notifications</SheetTitle>
          <SheetDescription>
            What changed in the engagement, sorted by urgency.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-3">
          {financial.total_value != null && (
            <Card className="bg-white p-4 ring-caution-100 shadow-soft">
              <div className="mb-1 flex items-center gap-2">
                <Badge variant="caution" size="sm">Outstanding</Badge>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                  Payment
                </span>
              </div>
              <div className="text-[14px] font-semibold text-ink">
                {formatMoney(financial.total_value, financial.currency)}
                {financial.invoice_reference && ` · Invoice #${financial.invoice_reference}`}
              </div>
              <p className="mt-1 text-[12px] text-ink-muted">
                Awaiting payment from client
              </p>
            </Card>
          )}

          {risks.map((r, i) => (
            <Card key={i} className="bg-white p-4 ring-s200 shadow-soft">
              <div className="mb-1 flex items-center gap-2">
                <Badge
                  variant={r.severity === "CRITICAL" ? "danger" : "caution"}
                  size="sm"
                >
                  {r.severity}
                </Badge>
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {r.category}
                </span>
              </div>
              <div className="text-[13.5px] font-semibold text-ink">{r.title}</div>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                {r.description}
              </p>
            </Card>
          ))}

          {!hasUnread && (
            <Card className="bg-white p-6 ring-s200 shadow-soft text-center text-[13px] text-ink-muted">
              You're all caught up.
            </Card>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
