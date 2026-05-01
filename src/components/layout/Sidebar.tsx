import { useEffect } from "react";
import { LayoutDashboard, Plug, Plus, X } from "lucide-react";
import type { EngagementSummary } from "@/lib/api/contracts";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface SidebarProps {
  engagements: EngagementSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddEngagement: () => void;
  onOpenIntegrations: () => void;
  onOpenDashboard: () => void;
  connectedIntegrationCount?: number;
  /** When true, render as a slide-over (mobile drawer mode). */
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({
  engagements,
  selectedId,
  onSelect,
  onAddEngagement,
  onOpenIntegrations,
  onOpenDashboard,
  connectedIntegrationCount = 0,
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  // Close drawer when Escape is pressed (mobile only)
  useEffect(() => {
    if (!mobileOpen || !onMobileClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onMobileClose}
          className="fixed inset-0 top-14 z-30 bg-ink/30 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        aria-label="Primary"
        className={
          mobileOpen
            ? "fixed left-0 top-14 z-40 flex h-[calc(100vh-3.5rem)] w-64 flex-col overflow-hidden border-r border-s200 bg-white shadow-card lg:static lg:z-auto lg:w-60 lg:bg-white/70 lg:backdrop-blur"
            : "sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 flex-none flex-col overflow-hidden border-r border-s200 bg-white/70 backdrop-blur lg:flex"
        }
      >
        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto p-2">
          {onMobileClose && (
            <div className="flex items-center justify-end px-2 lg:hidden">
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onMobileClose}
                className="flex h-7 w-7 items-center justify-center rounded text-ink-soft hover:bg-s100 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <SidebarLink
            icon={<LayoutDashboard className="h-4 w-4" />}
            label="Dashboard"
            onClick={() => {
              onOpenDashboard();
              onMobileClose?.();
            }}
          />

          <div className="mt-5 mb-1.5 flex items-center justify-between px-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-ink-faint">
              Engagements
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="New engagement"
                  onClick={() => {
                    onAddEngagement();
                    onMobileClose?.();
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded text-ink-faint transition-colors hover:bg-s100 hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs whitespace-normal text-[12px]">
                Drop in another engine-output JSON to add it as a new engagement.
              </TooltipContent>
            </Tooltip>
          </div>

          {engagements.length === 0 && (
            <div className="rounded-lg border border-dashed border-s300 px-3 py-4 text-center text-[11px] text-ink-muted">
              No engagements loaded.
            </div>
          )}

          {engagements.map((e) => {
            const isActive = e.id === selectedId;
            return (
              <button
                key={e.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  onSelect(e.id);
                  onMobileClose?.();
                }}
                className={`mb-1 flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                  isActive
                    ? "bg-brand-50 font-semibold text-brand-700"
                    : "font-medium text-ink-soft hover:bg-s100 hover:text-ink"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 flex-none rounded-full ${
                    e.status === "active" ? "bg-danger-500" : "bg-ink-faint"
                  }`}
                  aria-hidden="true"
                />
                <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
                  {e.label}
                </span>
                {e.uploaded && (
                  <span
                    title="Uploaded in this browser"
                    className="rounded bg-s100 px-1 text-[9px] font-bold uppercase text-ink-faint"
                  >
                    local
                  </span>
                )}
                {isActive && (
                  <span
                    className="h-1.5 w-1.5 flex-none rounded-full bg-danger-500"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          <SidebarSeparator label="More" className="mt-4" />
          <SidebarLink
            icon={<Plug className="h-4 w-4" />}
            label="Integrations"
            onClick={() => {
              onOpenIntegrations();
              onMobileClose?.();
            }}
            badge={connectedIntegrationCount > 0 ? String(connectedIntegrationCount) : undefined}
          />
        </nav>
      </aside>
    </>
  );
}

function SidebarLink({
  icon,
  label,
  onClick,
  badge,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-[9px] bg-transparent px-2.5 py-2 text-left text-[13px] font-semibold text-ink-soft transition-colors hover:bg-s100 hover:text-ink"
    >
      {icon}
      <span className="flex-1">{label}</span>
      {badge && (
        <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
          {badge}
        </span>
      )}
    </button>
  );
}

function SidebarSeparator({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={`mx-2 mb-1.5 mt-5 text-[10px] font-bold uppercase tracking-[0.22em] text-ink-faint ${className ?? ""}`}
    >
      {label}
    </div>
  );
}
