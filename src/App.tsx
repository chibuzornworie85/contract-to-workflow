import { lazy, Suspense, useEffect, useState } from "react";
import { findPartyByRole, partyInitials } from "@/lib/contract";
import {
  listEngagements,
  loadContract,
  type EngagementSummary,
} from "@/lib/api/contracts";
import type { Contract } from "@/types/contract";
import { useEffectiveContract } from "@/lib/use-effective-contract";
import { Topbar } from "@/components/layout/Topbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { SkipToMain } from "@/components/layout/SkipToMain";
import { Workspace } from "@/features/workspace/Workspace";
import {
  KEY_TO_TAB,
  TAB_IDS,
  TAB_STORAGE_KEY,
  type TabId,
} from "@/features/workspace/types";
import { listConnections } from "@/lib/api/integrations";
import { loadPreferences } from "@/lib/api/preferences";

/* ── lazy modal/sheet chunks — only loaded once the user opens them ── */
const HelpDialog = lazy(() => import("@/features/help/HelpDialog"));
const IntegrationsSheet = lazy(
  () => import("@/features/integrations/IntegrationsSheet"),
);
const AddEngagementDialog = lazy(
  () => import("@/features/engagements/AddEngagementDialog"),
);
const Dashboard = lazy(() => import("@/features/dashboard/Dashboard"));
const CoachMarks = lazy(() => import("@/features/onboarding/CoachMarks"));
const EngagementClosedOverlay = lazy(
  () => import("@/features/celebration/EngagementClosedOverlay"),
);
const WelcomeScreen = lazy(() => import("@/features/onboarding/WelcomeScreen"));

const SELECTED_ID_KEY = "fivani-selected-engagement";

type AppState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "ready"; engagements: EngagementSummary[]; selected: EngagementSummary; contract: Contract }
  | { status: "error"; error: Error };

export default function App() {
  const [state, setState] = useState<AppState>({ status: "loading" });
  // Honour the user's "Default tab" preference on first paint. `last` falls
  // back to the stored tab; an explicit tab id wins over the stored one.
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const prefs = loadPreferences();
    if (prefs.defaultTab !== "last") return prefs.defaultTab;
    return readStoredTab() ?? "plan";
  });
  const [selectedId, setSelectedId] = useState<string | null>(() => readStoredId());
  const [addOpen, setAddOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dashOpen, setDashOpen] = useState(() => readDashFromUrl());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [connectedCount, setConnectedCount] = useState<number>(() => listConnections().length);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!integrationsOpen) setConnectedCount(listConnections().length);
  }, [integrationsOpen]);

  // Load manifest, then load the selected (or first) contract.
  useEffect(() => {
    const ctrl = new AbortController();
    let cancelled = false;
    setState({ status: "loading" });

    (async () => {
      try {
        const engagements = await listEngagements(ctrl.signal);
        if (cancelled) return;
        if (engagements.length === 0) {
          // No manifest entries and no uploads — show the WelcomeScreen
          // instead of an error. This is the canonical first-run path.
          setState({ status: "empty" });
          return;
        }
        const targetId =
          (selectedId && engagements.find((e) => e.id === selectedId)?.id) ??
          engagements[0]!.id;
        const contract = await loadContract(targetId, ctrl.signal);
        if (cancelled) return;
        const selected = engagements.find((e) => e.id === targetId)!;
        setState({ status: "ready", engagements, selected, contract });
        if (selectedId !== targetId) setSelectedId(targetId);
      } catch (error: unknown) {
        if ((error as { name?: string }).name === "AbortError" || cancelled) return;
        setState({
          status: "error",
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, reloadKey]);

  useEffect(() => {
    if (selectedId) {
      try {
        localStorage.setItem(SELECTED_ID_KEY, selectedId);
      } catch {
        /* localStorage unavailable */
      }
    }
  }, [selectedId]);

  // ── Dashboard ↔ URL sync ───────────────────────────────────────────────
  // The Dashboard is a Sheet, but its open/closed state is mirrored to the
  // URL (`?view=dashboard`) so it's bookmarkable, shareable, and back-button
  // friendly. Adding a real router for one value would be overkill.
  useEffect(() => {
    const desired = dashOpen ? "dashboard" : null;
    const url = new URL(window.location.href);
    const current = url.searchParams.get("view");
    if (desired === current) return;
    if (desired) url.searchParams.set("view", desired);
    else url.searchParams.delete("view");
    window.history.replaceState({}, "", url.toString());
  }, [dashOpen]);

  useEffect(() => {
    function onPop() {
      setDashOpen(readDashFromUrl());
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(TAB_STORAGE_KEY, activeTab);
    } catch {
      /* localStorage unavailable */
    }
  }, [activeTab]);

  // Global shortcuts: 1-4 for tabs, P for print, ? for help
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const next = KEY_TO_TAB[e.key];
      if (next) {
        e.preventDefault();
        setActiveTab(next);
        return;
      }
      if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        // Mirror the toolbar's print meta-tagging so Cmd+P also gets a memo header.
        applyPrintMetaToBody();
        window.print();
        setTimeout(clearPrintMetaFromBody, 400);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (state.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center text-ink-muted">
        Loading engagements…
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto max-w-xl p-12">
        <h1 className="font-display text-2xl font-bold text-danger-500">
          Failed to load
        </h1>
        <p className="mt-2 text-ink-muted">{state.error.message}</p>
      </div>
    );
  }

  if (state.status === "empty") {
    return (
      <>
        <Suspense fallback={null}>
          <WelcomeScreen
            onAddEngagement={() => setAddOpen(true)}
            manifestEmpty
          />
        </Suspense>
        {addOpen && (
          <Suspense fallback={null}>
            <AddEngagementDialog
              open={addOpen}
              onOpenChange={setAddOpen}
              onAdded={(summary) => {
                setSelectedId(summary.id);
                setReloadKey((k) => k + 1);
                setAddOpen(false);
              }}
            />
          </Suspense>
        )}
      </>
    );
  }

  return (
    <ReadyShell
      state={state}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      setSelectedId={setSelectedId}
      addOpen={addOpen}
      setAddOpen={setAddOpen}
      integrationsOpen={integrationsOpen}
      setIntegrationsOpen={setIntegrationsOpen}
      dashOpen={dashOpen}
      setDashOpen={setDashOpen}
      helpOpen={helpOpen}
      setHelpOpen={setHelpOpen}
      sidebarOpen={sidebarOpen}
      setSidebarOpen={setSidebarOpen}
      connectedCount={connectedCount}
      onUploadAdded={(id) => {
        setSelectedId(id);
        setReloadKey((k) => k + 1);
      }}
    />
  );
}

interface ReadyShellProps {
  state: { status: "ready"; engagements: EngagementSummary[]; selected: EngagementSummary; contract: Contract };
  activeTab: TabId;
  setActiveTab: (next: TabId) => void;
  setSelectedId: (id: string | null) => void;
  addOpen: boolean;
  setAddOpen: (v: boolean) => void;
  integrationsOpen: boolean;
  setIntegrationsOpen: (v: boolean) => void;
  dashOpen: boolean;
  setDashOpen: (v: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (v: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  connectedCount: number;
  onUploadAdded: (id: string) => void;
}

function ReadyShell({
  state,
  activeTab,
  setActiveTab,
  setSelectedId,
  addOpen,
  setAddOpen,
  integrationsOpen,
  setIntegrationsOpen,
  dashOpen,
  setDashOpen,
  helpOpen,
  setHelpOpen,
  sidebarOpen,
  setSidebarOpen,
  connectedCount,
  onUploadAdded,
}: ReadyShellProps) {
  const { engagements, selected } = state;
  // Apply user date overrides on top of the engine output
  const contract = useEffectiveContract(state.contract);
  const provider = findPartyByRole(contract.extraction.parties, "Service Provider");
  const _initials = provider?.name ? partyInitials(provider.name) : "—";
  void _initials;

  return (
    <>
      <SkipToMain />
      <Topbar
        contract={contract}
        provider={provider}
        onNavigate={setActiveTab}
        onNewEngagement={() => setAddOpen(true)}
        onToggleSidebar={() => setSidebarOpen(true)}
        onShowShortcuts={() => setHelpOpen(true)}
      />
      <div className="mx-auto flex max-w-[1680px]">
        <Sidebar
          engagements={engagements}
          selectedId={selected.id}
          onSelect={setSelectedId}
          onAddEngagement={() => setAddOpen(true)}
          onOpenIntegrations={() => setIntegrationsOpen(true)}
          onOpenDashboard={() => setDashOpen(true)}
          connectedIntegrationCount={connectedCount}
          mobileOpen={sidebarOpen}
          onMobileClose={() => setSidebarOpen(false)}
        />
        <Workspace
          contract={contract}
          activeTab={activeTab}
          onActiveTabChange={setActiveTab}
          onOpenDashboard={() => setDashOpen(true)}
        />
      </div>

      {/* Lazy modals: we only mount them on first open, then keep them mounted so they animate
          out cleanly. The `lazy()` import only fires on the first render, so there's no
          chunk fetch unless the user actually opens the dialog. */}
      {helpOpen && (
        <Suspense fallback={null}>
          <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
        </Suspense>
      )}
      {integrationsOpen && (
        <Suspense fallback={null}>
          <IntegrationsSheet
            open={integrationsOpen}
            onOpenChange={setIntegrationsOpen}
            notificationPoints={
              contract.workflow?.automation_opportunities?.notification_points ?? []
            }
          />
        </Suspense>
      )}
      {addOpen && (
        <Suspense fallback={null}>
          <AddEngagementDialog
            open={addOpen}
            onOpenChange={setAddOpen}
            onAdded={(summary) => onUploadAdded(summary.id)}
          />
        </Suspense>
      )}
      {dashOpen && (
        <Suspense fallback={null}>
          <Dashboard
            open={dashOpen}
            onOpenChange={setDashOpen}
            onSelect={(id) => setSelectedId(id)}
          />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <CoachMarks />
      </Suspense>
      <Suspense fallback={null}>
        <EngagementClosedOverlay contract={contract} />
      </Suspense>
    </>
  );
}

function readStoredTab(): TabId | null {
  try {
    const v = localStorage.getItem(TAB_STORAGE_KEY);
    return v && (TAB_IDS as readonly string[]).includes(v) ? (v as TabId) : null;
  } catch {
    return null;
  }
}

function readStoredId(): string | null {
  try {
    return localStorage.getItem(SELECTED_ID_KEY);
  } catch {
    return null;
  }
}

/** Read `?view=dashboard` from the current URL — used to deep-link the Dashboard. */
function readDashFromUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("view") === "dashboard";
  } catch {
    return false;
  }
}

/** Stamp the current engagement title + date onto <body> so the @media print
 *  stylesheet can render a memo header/footer. Mirrored from WorkspaceToolbar. */
function applyPrintMetaToBody(): void {
  const crumb = document.querySelector('nav[aria-label="Breadcrumb"]');
  const heroTitle = document.querySelector('section h1[data-tour="hero-number"]');
  const title = (
    crumb?.querySelector('[aria-current="page"]')?.textContent ??
    heroTitle?.textContent ??
    "Engagement"
  ).trim();
  const date = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  document.body.setAttribute("data-print-title", title);
  document.body.setAttribute(
    "data-print-meta",
    `Printed ${date} · ${window.location.host}`,
  );
  document.body.setAttribute("data-print-engagement", title);
}

function clearPrintMetaFromBody(): void {
  document.body.removeAttribute("data-print-title");
  document.body.removeAttribute("data-print-meta");
  document.body.removeAttribute("data-print-engagement");
}
