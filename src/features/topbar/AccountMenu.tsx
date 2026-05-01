import { useEffect, useState } from "react";
import type { Party } from "@/types/contract";
import { partyInitials } from "@/lib/contract";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Keyboard,
  RotateCcw,
  Sparkles,
  Trash2,
  LayoutGrid,
} from "lucide-react";
import { toast } from "sonner";
import {
  loadPreferences,
  savePreferences,
  subscribe as subscribePrefs,
  type Preferences,
} from "@/lib/api/preferences";
import { TAB_LABELS } from "@/features/workspace/types";

interface AccountMenuProps {
  provider?: Party;
  /** Open the keyboard-shortcut help dialog. Wired from the topbar. */
  onShowShortcuts?: () => void;
}

/**
 * Account / preferences menu. Folds together:
 *   - Profile presence (name, email, role)
 *   - Real preferences (default landing tab)
 *   - Help-adjacent actions (shortcuts dialog, tour restart)
 *   - Destructive escape hatch (reset workspace data)
 */
export function AccountMenu({ provider, onShowShortcuts }: AccountMenuProps) {
  const initials = provider?.name ? partyInitials(provider.name) : "—";
  const name = provider?.name ?? "Unknown";
  const email = provider?.email ?? "—";

  const [prefs, setPrefs] = useState<Preferences>(() => loadPreferences());
  useEffect(() => subscribePrefs(() => setPrefs(loadPreferences())), []);

  function setDefaultTab(value: Preferences["defaultTab"]) {
    savePreferences({ ...prefs, defaultTab: value });
    toast.success("Default tab updated", {
      description:
        value === "last"
          ? "Engagements re-open on the tab you last viewed."
          : `Engagements now open on ${TAB_LABELS[value]}.`,
    });
  }

  function restartTour() {
    try {
      localStorage.removeItem("fivani-tour-completed");
      localStorage.removeItem("fivani-coachmarks-completed");
    } catch {
      /* */
    }
    toast.success("Tour reset", {
      description: "Reload the page to see it again.",
    });
  }

  function resetWorkspace() {
    if (
      !confirm(
        "Reset all local workspace data? This clears payments, completion ticks, date overrides, integrations, activity log, and uploads. The contract data itself stays intact.",
      )
    )
      return;
    try {
      // Be conservative: only clear our namespace.
      const keysToWipe = Object.keys(localStorage).filter((k) =>
        k.startsWith("fivani-"),
      );
      keysToWipe.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* */
    }
    toast.success("Workspace data cleared", {
      description: "Reload the page for a clean slate.",
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700 transition-colors hover:brightness-95 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="px-3 py-2">
          <div className="text-[13px] font-semibold text-ink">{name}</div>
          {email !== "—" && (
            <div className="text-[11px] font-normal text-ink-muted truncate">
              {email}
            </div>
          )}
          {provider?.role && (
            <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700">
              {provider.role}
            </div>
          )}
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {/* Default landing tab — a real preference, not a placeholder */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2">
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="flex-1">Default tab</span>
            <span className="text-[10.5px] text-ink-muted">
              {prefs.defaultTab === "last" ? "Last viewed" : TAB_LABELS[prefs.defaultTab]}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-52">
            <DropdownMenuLabel className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-ink-faint">
              When opening an engagement
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={prefs.defaultTab}
              onValueChange={(v) => setDefaultTab(v as Preferences["defaultTab"])}
            >
              <DropdownMenuRadioItem value="last">Last viewed</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="plan">Now</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="chart">Timeline</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="playbook">Playbook</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="contract">Reference</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSeparator />

        {onShowShortcuts && (
          <DropdownMenuItem onSelect={onShowShortcuts} className="gap-2">
            <Keyboard className="h-3.5 w-3.5" />
            <span className="flex-1">Keyboard shortcuts</span>
            <kbd className="rounded border border-s200 bg-s100 px-1 py-px font-mono text-[9.5px] text-ink-faint">
              ?
            </kbd>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={restartTour} className="gap-2">
          <Sparkles className="h-3.5 w-3.5" />
          Restart tour
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={resetWorkspace}
          className="gap-2 text-danger-500 focus:bg-danger-50 focus:text-danger-500"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="flex-1">Reset workspace data</span>
          <RotateCcw className="h-3 w-3 opacity-60" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
