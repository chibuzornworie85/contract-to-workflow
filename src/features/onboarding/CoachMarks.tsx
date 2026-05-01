import { useLayoutEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, X } from "lucide-react";
import { logActivity } from "@/lib/api/activity";

const STORAGE_KEY = "fivani-coachmarks-completed";

interface Step {
  /** CSS selector to anchor the popover against. */
  target: string;
  /** Heading shown in the popover. */
  title: string;
  /** Body copy. */
  body: string;
  /** Where to position relative to the target ("bottom" most common). */
  placement?: "bottom" | "top" | "right";
}

const STEPS: Step[] = [
  {
    target: '[data-tour="hero-number"]',
    title: "Engagements, executed.",
    body: "The number on the hero is what to know in one glance — outstanding amount when you're chasing payment, total value when you're mid-flight.",
    placement: "bottom",
  },
  {
    target: 'button[title="Search clauses, parties, obligations…"]',
    title: "Search anything.",
    body: "Press ⌘K (or Ctrl + K). Search across clauses, parties, obligations, and contingency scenarios. Picking a result navigates straight to its tab.",
    placement: "bottom",
  },
  {
    target: 'aside[aria-label="Primary"]',
    title: "Switch engagements.",
    body: "Drop another engine-output JSON in via the + button to add an engagement. The Dashboard link aggregates all of them.",
    placement: "right",
  },
];

/**
 * Inline coachmarks — three popovers anchored to real elements on the page,
 * shown once on first run. Replaces the generic Welcome dialog.
 */
export function CoachMarks() {
  const [open, setOpen] = useState(() => !readCompleted());
  const [step, setStep] = useState(0);
  const [position, setPosition] = useState<{
    top: number; left: number; width: number; height: number; placement: Step["placement"];
  } | null>(null);

  // Recompute the popover position whenever the step or window changes
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const target = document.querySelector(STEPS[step]!.target);
      if (!target) {
        setPosition(null);
        return;
      }
      const rect = (target as HTMLElement).getBoundingClientRect();
      // Scroll into view if the target is off-screen
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        (target as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setPosition({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        placement: STEPS[step]!.placement ?? "bottom",
      });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [open, step]);

  if (!open) return null;
  if (!position) return null;

  function dismiss() {
    setOpen(false);
    writeCompleted();
    logActivity({
      contractId: null,
      kind: "tour.completed",
      message: "Coachmark tour completed",
    });
  }

  function next() {
    if (step < STEPS.length - 1) setStep(step + 1);
    else dismiss();
  }

  function back() {
    if (step > 0) setStep(step - 1);
  }

  const popoverStyle = computePopoverStyle(position);
  const isLast = step === STEPS.length - 1;
  const cur = STEPS[step]!;

  return (
    <>
      {/* Dim backdrop with cut-out around the target */}
      <div
        className="pointer-events-none fixed inset-0 z-40"
        style={{
          background: `radial-gradient(circle at ${position.left + position.width / 2}px ${position.top + position.height / 2}px, transparent ${Math.max(position.width, position.height) * 0.7}px, rgba(15, 23, 42, 0.45) ${Math.max(position.width, position.height)}px)`,
        }}
      />
      {/* Highlight ring around the target */}
      <div
        className="pointer-events-none fixed z-40 rounded-md ring-2 ring-brand-500 ring-offset-2 transition-all"
        style={{
          top: position.top - 4,
          left: position.left - 4,
          width: position.width + 8,
          height: position.height + 8,
        }}
      />
      {/* The popover itself */}
      <Card
        role="dialog"
        aria-label={cur.title}
        className="fixed z-50 w-[320px] bg-white p-4 shadow-card"
        style={popoverStyle}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700">
            <Sparkles className="h-3 w-3" /> Tour · {step + 1} of {STEPS.length}
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close tour"
            className="flex h-6 w-6 items-center justify-center rounded text-ink-faint hover:bg-s100 hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="font-display text-[16px] font-bold leading-snug text-ink">
          {cur.title}
        </div>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
          {cur.body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-5 rounded-full transition-colors ${
                  i === step ? "bg-brand-500" : "bg-s200"
                }`}
              />
            ))}
          </div>
          <div className="flex gap-1.5">
            {step > 0 && (
              <Button size="sm" variant="ghost" onClick={back} className="text-[11px]">
                Back
              </Button>
            )}
            <Button size="sm" onClick={next} className="text-[11px]">
              {isLast ? "Get started" : "Next"}
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}

function computePopoverStyle(p: {
  top: number; left: number; width: number; height: number; placement: Step["placement"];
}): React.CSSProperties {
  const POPOVER_W = 320;
  const GAP = 12;
  const placement = p.placement ?? "bottom";

  if (placement === "right") {
    return {
      top: clamp(p.top + p.height / 2 - 60, 16, window.innerHeight - 200),
      left: clamp(p.left + p.width + GAP, 16, window.innerWidth - POPOVER_W - 16),
    };
  }
  if (placement === "top") {
    return {
      top: clamp(p.top - 180, 16, window.innerHeight - 200),
      left: clamp(p.left + p.width / 2 - POPOVER_W / 2, 16, window.innerWidth - POPOVER_W - 16),
    };
  }
  // bottom
  return {
    top: clamp(p.top + p.height + GAP, 16, window.innerHeight - 200),
    left: clamp(p.left + p.width / 2 - POPOVER_W / 2, 16, window.innerWidth - POPOVER_W - 16),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function readCompleted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCompleted(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* */
  }
}

export default CoachMarks;
