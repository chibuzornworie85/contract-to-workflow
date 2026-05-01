import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronDown } from "lucide-react";
import {
  isResourceSecured,
  securedCount,
  setResourceSecured,
  subscribe,
} from "@/lib/api/resources";
import { logActivity } from "@/lib/api/activity";

interface ResourcesChecklistProps {
  contractId: string;
  resources: string[];
}

/**
 * Engine-listed `workflow.resource_requirements`. Each item is a checkbox the
 * user can flip when the resource is secured. Persists to localStorage so the
 * Provider has a "did I get all access I need?" view of every engagement.
 */
export function ResourcesChecklist({ contractId, resources }: ResourcesChecklistProps) {
  const [tick, setTick] = useState(0);
  useEffect(() => subscribe(() => setTick((t) => t + 1)), []);
  void tick;

  if (resources.length === 0) return null;
  const total = resources.length;
  const done = securedCount(contractId, total);
  const allSecured = done === total;
  // Default open if there's still work to do, default collapsed when fully
  // secured — keeps the right rail compact once kickoff is complete.
  const [open, setOpen] = useState(!allSecured);

  return (
    <Card className="overflow-hidden bg-white ring-s200 shadow-soft">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-s100/40"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">
            Resources
          </div>
          <h3 className="font-display text-[15px] font-bold leading-tight text-ink">
            What you need to execute
          </h3>
        </div>
        <Badge variant={allSecured ? "success" : "neutral"} size="sm">
          {done} / {total}
        </Badge>
        <ChevronDown
          className={`h-4 w-4 flex-none text-ink-faint transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <ul className="border-t border-s100">
          {resources.map((r, i) => (
            <ResourceRow
              key={i}
              contractId={contractId}
              text={r}
              index={i}
              isLast={i === resources.length - 1}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function ResourceRow({
  contractId,
  text,
  index,
  isLast,
}: {
  contractId: string;
  text: string;
  index: number;
  isLast: boolean;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => subscribe(() => setTick((t) => t + 1)), []);
  void tick;

  const secured = isResourceSecured(contractId, index);

  function toggle() {
    setResourceSecured(contractId, index, !secured);
    logActivity({
      contractId,
      kind: "generic",
      message: secured ? `Resource marked unsecured` : `Resource secured`,
      detail: text,
    });
  }

  return (
    <li
      className={`flex items-start gap-3 px-4 py-3 ${isLast ? "" : "border-b border-s100"} ${
        secured ? "bg-success-50/40" : ""
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={secured}
        aria-label={secured ? "Mark resource unsecured" : "Mark resource secured"}
        onClick={toggle}
        className={`mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded border transition-all ${
          secured
            ? "border-success-500 bg-success-500 text-white"
            : "border-s300 bg-white hover:border-brand-500"
        }`}
      >
        {secured && (
          <Check
            className="h-3 w-3 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in-0 motion-safe:duration-200"
            strokeWidth={3}
          />
        )}
      </button>
      <span
        className={`text-[13px] leading-relaxed ${
          secured ? "text-ink-muted line-through" : "text-ink"
        }`}
      >
        {text}
      </span>
    </li>
  );
}
