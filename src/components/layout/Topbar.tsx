import type { Party, Contract } from "@/types/contract";
import type { TabId } from "@/features/workspace/types";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { AccountMenu } from "@/features/topbar/AccountMenu";
import { SearchCommand } from "@/features/topbar/SearchCommand";
import { Menu, Plus } from "lucide-react";

interface TopbarProps {
  contract: Contract;
  provider?: Party;
  onNavigate: (tab: TabId) => void;
  onNewEngagement: () => void;
  onToggleSidebar?: () => void;
  onShowShortcuts?: () => void;
}

export function Topbar({
  contract,
  provider,
  onNavigate,
  onNewEngagement,
  onToggleSidebar,
  onShowShortcuts,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-s200/70 bg-white/85 px-3 backdrop-blur-xl sm:gap-3 sm:px-6">
      {/* Mobile: hamburger to open Sidebar */}
      {onToggleSidebar && (
        <button
          type="button"
          aria-label="Open navigation"
          onClick={onToggleSidebar}
          className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] text-ink-soft transition-colors hover:bg-s100 hover:text-ink lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>
      )}

      <div className="flex flex-none items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-gradient-to-br from-brand-500 to-brand-700 font-display text-[15px] font-black tracking-tight text-white">
          F
        </div>
        <div className="hidden h-5 w-px bg-s200 sm:block" />
        <div className="hidden flex-col leading-tight sm:flex">
          <span className="text-[12px] font-bold tracking-tight text-ink">
            Fivani
          </span>
          <span className="font-display text-[10px] italic text-ink-muted">
            Engagements, executed.
          </span>
        </div>
      </div>

      <SearchCommand contract={contract} onNavigate={onNavigate} />

      <button
        type="button"
        onClick={onNewEngagement}
        className="hidden items-center gap-1.5 rounded-[9px] bg-brand-500 px-3.5 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-600 sm:flex"
        title="Add a new engagement"
      >
        <Plus className="h-3.5 w-3.5" />
        New
      </button>
      <button
        type="button"
        onClick={onNewEngagement}
        aria-label="Add a new engagement"
        className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] bg-brand-500 text-white transition-colors hover:bg-brand-600 sm:hidden"
      >
        <Plus className="h-4 w-4" />
      </button>

      <NotificationCenter contractId={contract.contract_id} />
      <AccountMenu provider={provider} onShowShortcuts={onShowShortcuts} />
    </header>
  );
}
