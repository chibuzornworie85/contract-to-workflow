import { useEffect, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar, Pencil, RotateCcw } from "lucide-react";
import { formatDate } from "@/lib/format";
import {
  clearOverride,
  getOverride,
  setOverride,
  subscribe,
} from "@/lib/api/dates";
import { logActivity } from "@/lib/api/activity";
import { toastWithUndo } from "@/lib/toast-undo";

interface EditableDateProps {
  /** Contract id used for the override key. */
  contractId: string;
  /** Dot-delimited path into the Contract shape, e.g. `extraction.timeline.milestones.0.date` */
  path: string;
  /** The value rendered today — already includes any override applied upstream. */
  value: string | null;
  /** The original value from the engine output, used for the Reset button + tooltip. */
  original: string | null;
  /** Optional human label for activity log + tooltip ("Delivery milestone", etc.) */
  label?: string;
  /** Show the value formatted as `formatDate` (default), or as a raw `<time>` string. */
  display?: "formatted" | "raw";
  /** Compact rendering (just the icon, no value). Useful when caller renders the value separately. */
  iconOnly?: boolean;
  /** Class for the trigger button. */
  className?: string;
}

/**
 * Click-to-edit date control. Uses a Popover with a native `<input type="date">`
 * for keyboard + accessibility. Saves to the dates override store; the rest of
 * the app picks up the change reactively via `useEffectiveContract`.
 */
export function EditableDate({
  contractId,
  path,
  value,
  original,
  label,
  display = "formatted",
  iconOnly = false,
  className,
}: EditableDateProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [isOverridden, setIsOverridden] = useState(
    () => getOverride(contractId, path) !== null,
  );

  // Track whether an override exists so we can show the Reset button + dot
  useEffect(() => {
    const refresh = () => setIsOverridden(getOverride(contractId, path) !== null);
    refresh();
    return subscribe(refresh);
  }, [contractId, path]);

  // Reset the draft whenever value changes externally
  useEffect(() => {
    if (open) setDraft(value ?? "");
  }, [value, open]);

  const labelDisplay =
    display === "raw"
      ? value ?? "—"
      : value
        ? formatDate(value)
        : "—";

  function save() {
    if (!draft) return;
    setOverride(contractId, path, draft);
    logActivity({
      contractId,
      kind: "generic",
      message: label
        ? `${label} updated`
        : `Date updated`,
      detail: original
        ? `${formatDate(original)} → ${formatDate(draft)}`
        : `Set to ${formatDate(draft)}`,
    });
    toastWithUndo({
      message: label ? `${label} updated` : "Date updated",
      description: original
        ? `${formatDate(original)} → ${formatDate(draft)}`
        : undefined,
      undo: () => {
        if (original) {
          setOverride(contractId, path, original);
        } else {
          clearOverride(contractId, path);
        }
        logActivity({
          contractId,
          kind: "generic",
          message: `Date change reverted`,
        });
      },
    });
    setOpen(false);
  }

  function reset() {
    clearOverride(contractId, path);
    logActivity({
      contractId,
      kind: "generic",
      message: label ? `${label} reset to original` : "Date reset",
      detail: original ? `Restored ${formatDate(original)}` : undefined,
    });
    setDraft(original ?? "");
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label ? `Edit ${label}` : "Edit date"}
          className={`group/edit-date inline-flex items-center gap-1 rounded text-left transition-colors hover:bg-s100 focus-visible:bg-s100 focus-visible:outline-none ${
            iconOnly ? "p-1" : "px-1 py-0.5"
          } ${className ?? ""}`}
        >
          {!iconOnly && <span className="font-semibold text-ink">{labelDisplay}</span>}
          <Pencil className="h-3 w-3 text-ink-faint opacity-0 transition-opacity group-hover/edit-date:opacity-100 group-focus-visible/edit-date:opacity-100" />
          {isOverridden && (
            <span
              className="h-1.5 w-1.5 flex-none rounded-full bg-brand-500"
              aria-label="Date overridden by you"
              title="Edited by you"
            />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-72 p-3">
        <div className="space-y-2">
          {label && (
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted">
              <Calendar className="h-3 w-3" /> {label}
            </div>
          )}
          <input
            type="date"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-md border border-s200 bg-white px-2.5 py-1.5 font-mono text-[12.5px] text-ink outline-none focus:border-brand-500"
          />
          {original && original !== value && (
            <div className="text-[10.5px] text-ink-muted">
              Original from engine: <b className="text-ink-soft">{formatDate(original)}</b>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={reset}
              disabled={!isOverridden}
              className="gap-1 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </Button>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen(false)}
                className="text-[11px]"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={save}
                disabled={!draft || draft === value}
                className="text-[11px]"
              >
                Save
              </Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
