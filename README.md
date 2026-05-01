# Fivani Contract Workflow — App

React + TypeScript + Vite + Tailwind v4 + shadcn/ui.

The UI takes the JSON output of the contract analysis engine and turns it
into a project-management workspace.

## Stack

- **Vite 8** + **React 19** + **TypeScript 6** (strict)
- **Tailwind v4** with HiFi design tokens preserved verbatim in `src/index.css`
- **shadcn/ui** (Radix base, Lucide icons). Body font is **Inter**, display **Fraunces**, mono **JetBrains Mono** to match the HiFi.
- Path alias: `@/*` → `src/*`

## Layout

```
src/
  App.tsx                       top-level: load manifest, mount shell
  main.tsx                      entrypoint with TooltipProvider
  index.css                     Tailwind import + design tokens + print stylesheet
  components/
    layout/                     Topbar, Sidebar, SkipToMain
    ui/                         shadcn primitives
  features/
    workspace/                  shell + tabs + toolbar
    parties/                    PartiesSection
    obligations/                RaciMatrix
    deliverables/               DeliverablesSection (criteria + checklist + key dates)
    financial/                  FinancialSection
    clauses/                    ClausesGrid + GovernanceFooter
    workflow/                   EngagementStory + WorkflowPhases
    timeline/                   Gantt
    plan/                       PaymentLadder + PhaseAside + TodayActions
    risks/                      OperationalRisks
    health/                     HealthDashboard
    charts/                     CashFlowChart + LeverageTrajectory
    playbook/                   PlaybookScenarios + SilenceLadder + TemplateLibrary
    topbar/                     NotificationsSheet + AccountMenu + SearchCommand
    engagements/                AddEngagementDialog
    help/                       HelpDialog
    footer/                     EngineFooter
  lib/
    api/contracts.ts            typed API client (manifest + load + upload)
    contract.ts                 backwards-compat re-exports + party helpers
    derive.ts                   heuristics (deriveClauseOk)
    format.ts                   formatMoney / formatDate / maskAccountNumber
    utils.ts                    cn() from shadcn
  types/
    contract.ts                 TS types for engine output
public/
  contracts/
    index.json                  manifest of available engagements
    fivani-israel.json          per-contract analysis output
  staticwebapp.config.json      Azure SWA routing (SPA fallback)
```

## Multi-engagement architecture

The app loads a manifest from `/contracts/index.json`, then loads the selected
engagement's contract JSON from `/contracts/<id>.json`. Both endpoints are
abstracted behind `src/lib/api/contracts.ts`.

```ts
// in any component
import { listEngagements, loadContract } from "@/lib/api/contracts";
const engagements = await listEngagements();   // EngagementSummary[]
const contract    = await loadContract(id);    // Contract
```

The selected engagement persists across reloads via `localStorage`
(`fivani-selected-engagement`).

### Browser-side uploads

Click the **+** in the sidebar's *Engagements* section, or **+ New** in the
topbar. The `AddEngagementDialog` accepts a JSON file or pasted text, runs
basic schema validation (`engine_version` + `contract_id` + `extraction.parties`
required), and stores the contract in `localStorage` under
`fivani-uploaded-contracts`. Uploads are merged into the manifest list,
tagged `local`, and selectable like any other engagement. No server round-trip.

### Swapping in a real backend

Both endpoint URLs are env-driven. To point the app at a REST API:

```
# .env.local
VITE_CONTRACTS_BASE_URL=https://api.example.com/contracts
VITE_MANIFEST_URL=https://api.example.com/contracts/manifest
```

The expected response shapes match the static files:

- `MANIFEST_URL` → `{ "version": 1, "contracts": EngagementSummary[] }`
- `${BASE_URL}/${id}.json` → `Contract` (engine v5+ schema)

The `EngagementSummary` interface is exported from `@/lib/api/contracts`.

## Data flow

```
manifest (listEngagements) ─┐
                            ├─→ App state ─→ <Workspace> + <Sidebar>
contract  (loadContract id)─┘
```

Per-tab data is derived inside each feature module — no central store. The
TabId is lifted to App so `SearchCommand` (⌘K) can navigate to a tab when
the user picks a result.

## Scripts

```
npm run dev         local dev server (port 5175)
npm run build       tsc -b && vite build → dist/
npm run preview     serve dist/
npm run lint        eslint
```

## Keyboard shortcuts

| Key | Action |
|---|---|
| `1` `2` `3` `4` | Switch to Plan / Chart / Playbook / Contract |
| `⌘K` `Ctrl+K` | Open search palette |
| `?` | Open shortcuts help |
| `P` | Print / save as PDF |
| `Esc` | Close any overlay |
