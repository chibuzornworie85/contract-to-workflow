import { useState } from "react";
import type { CriticalFlag } from "@/types/contract";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AlertOctagon, ChevronRight } from "lucide-react";

interface CriticalFlagsBannerProps {
  flags: CriticalFlag[];
  /**
   * `lead` renders the dramatic day-0 version — bigger headline, full first
   * flag inline, prominent action ribbon. Use when the engagement isn't yet
   * about chasing payment (pre-signing / in-progress).
   * `compact` renders the slim banner used on post-delivery surfaces.
   */
  variant?: "lead" | "compact";
}

/**
 * Surfaces engine `intelligence.critical_flags` at the top of the Now tab when
 * one or more critical-severity flags exist. Click → drawer with each flag.
 */
export function CriticalFlagsBanner({
  flags,
  variant = "compact",
}: CriticalFlagsBannerProps) {
  const critical = flags.filter((f) =>
    /^critical$/i.test(f.severity) || /^high$/i.test(f.severity),
  );
  const [open, setOpen] = useState(false);

  if (critical.length === 0) return null;

  return (
    <>
      {variant === "lead" ? (
        <Card className="bg-gradient-to-br from-danger-50/80 via-danger-50/40 to-white ring-danger-200 shadow-card">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:gap-5">
            <div
              aria-hidden="true"
              className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-danger-500 text-white shadow-soft"
            >
              <AlertOctagon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Badge variant="danger" size="sm">Read this first</Badge>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
                  {critical.length} of {flags.length}
                </span>
              </div>
              <h2 className="mt-1 font-display text-[20px] font-bold leading-tight text-ink sm:text-[22px]">
                Your contract has {critical.length} {critical.length === 1 ? "issue" : "issues"} you should know about.
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                <span className="font-semibold text-ink">{critical[0]!.description}</span>{" "}
                {critical[0]!.action_required && (
                  <span className="text-ink-muted">{critical[0]!.action_required}</span>
                )}
              </p>
              {critical.length > 1 && (
                <div className="mt-2 text-[11.5px] text-ink-muted">
                  +{critical.length - 1} more flag{critical.length - 1 === 1 ? "" : "s"} to review.
                </div>
              )}
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => setOpen(true)}
                  className="gap-1.5 bg-danger-500 hover:bg-danger-500/90"
                >
                  Review all flags
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="bg-danger-50/60 ring-danger-100 shadow-soft">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-danger-50"
          >
            <AlertOctagon className="h-5 w-5 flex-none text-danger-500" />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-danger-500">
                {critical.length} critical flag{critical.length === 1 ? "" : "s"} on
                this engagement
              </div>
              <div className="truncate text-[11.5px] text-ink-soft">
                {critical[0]!.description}
                {critical.length > 1 && ` · +${critical.length - 1} more`}
              </div>
            </div>
            <Badge variant="danger" size="sm">Review</Badge>
            <ChevronRight className="h-4 w-4 flex-none text-danger-500" />
          </button>
        </Card>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full sm:max-w-lg p-6 overflow-y-auto">
          <SheetHeader className="px-0 text-left">
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="danger" size="sm" className="gap-1">
                <AlertOctagon className="h-3 w-3" /> Critical flags
              </Badge>
              <span className="text-[10.5px] uppercase tracking-wider text-ink-muted">
                {critical.length} of {flags.length}
              </span>
            </div>
            <SheetTitle className="font-display text-xl text-left">
              Engine-flagged blockers
            </SheetTitle>
            <SheetDescription className="text-left">
              These flags must be resolved before or during execution. Each
              includes the field path it came from + the action required.
            </SheetDescription>
          </SheetHeader>

          <ol className="mt-5 space-y-3">
            {critical.map((f, i) => (
              <FlagDetail key={i} flag={f} />
            ))}
          </ol>

          <div className="mt-5 flex justify-end border-t border-s100 pt-4">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function FlagDetail({ flag }: { flag: CriticalFlag }) {
  return (
    <li>
      <Card className="bg-white p-4 ring-danger-100 shadow-soft">
        <div className="mb-1.5 flex items-center gap-2">
          <Badge variant="danger" size="sm">{flag.severity}</Badge>
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            {flag.flag}
          </span>
        </div>
        <div className="text-[13px] font-semibold text-ink">{flag.description}</div>
        {flag.field && (
          <div className="mt-1 font-mono text-[10.5px] text-ink-muted">
            {flag.field}
          </div>
        )}
        <div className="mt-2 rounded-md border border-success-100 bg-success-50/60 p-2.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-success-500">
            Action required
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            {flag.action_required}
          </p>
        </div>
      </Card>
    </li>
  );
}
