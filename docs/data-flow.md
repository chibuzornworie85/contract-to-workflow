# Fivani · Data Flow Reference

**Audience**: backend engineer plugging an analysis-engine endpoint into the Fivani UI; frontend engineer auditing what each surface needs.

**Status**: written against engine schema `v3.1.0` / engine version `5.0.0` / Fivani UI build of 2026-04-30.

---

## 1 · The three layers

```
   ┌───────────────────────────────────────────────────────────────┐
   │   1.  ENGINE OUTPUT  (immutable per analysis run)             │
   │   Big JSON describing the signed contract                     │
   │   Lives at: GET /contracts/{id}.json                          │
   └─────────────────────┬─────────────────────────────────────────┘
                         │  validated + cached
                         ▼
   ┌───────────────────────────────────────────────────────────────┐
   │   2.  API CLIENT  (src/lib/api/contracts.ts)                  │
   │   Single source of truth for fetching engagement data         │
   │   Exposes:  listEngagements()  loadContract(id)               │
   └─────────────────────┬─────────────────────────────────────────┘
                         │  consumed via React props
                         ▼
   ┌───────────────────────────────────────────────────────────────┐
   │   3.  UI COMPONENTS  (src/features/**)                        │
   │   Each component reads only the fields it needs               │
   │   Mutations to *user* state go to localStorage APIs           │
   └─────────────────────┬─────────────────────────────────────────┘
                         │
                         ▼
   ┌───────────────────────────────────────────────────────────────┐
   │   4.  LOCAL STATE  (localStorage + subscribe pattern)         │
   │   Client-only mutations: payments paid, tasks ticked, etc.    │
   │   See § 6 for the full list of namespaced keys                │
   └───────────────────────────────────────────────────────────────┘
```

The contract data **never mutates** in the UI. Every user action that changes something (mark paid, tick a task, override a date) writes to a localStorage namespace, never to `contract.*`. This means the engine output stays canonical and re-analysis can replace it cleanly.

---

## 2 · Endpoints to implement

The UI talks to the backend via two URLs, both controlled by environment variables:

| Env var | Default | Purpose |
|---|---|---|
| `VITE_CONTRACTS_BASE_URL` | `/contracts` | Base URL for contract fetches |
| `VITE_MANIFEST_URL` | `${BASE_URL}/index.json` | URL of the engagement manifest |

To plug in a real backend, set these to point at your API.

### 2.1 `GET {MANIFEST_URL}` → manifest

Returns the list of engagements the user can see.

**Response shape** (`src/lib/api/contracts.ts:Manifest`):
```ts
{
  version: 1,
  contracts: [
    {
      id: "fivani-israel",                    // required, unique
      label: "Fivani × Israel UI",            // required, shown in sidebar
      client: "Fivani LTD",                   // optional
      provider: "Israel Ajala",               // optional
      status: "active",                       // active | completed | archived
      phase: "Post-delivery · Awaiting payment", // optional, display only
      outstanding: "₦300,000",                // optional, already-formatted
      lastUpdated: "2026-04-25T10:00:00Z",    // optional, ISO 8601
      contractUrl: "/contracts/fivani-israel.json"  // optional, defaults to {BASE_URL}/{id}.json
    },
    ...
  ]
}
```

**Caching**: the UI calls this once per app load; user-uploaded engagements are merged client-side from localStorage.

**Empty case**: an empty `contracts: []` triggers the WelcomeScreen first-run flow (see `src/features/onboarding/WelcomeScreen.tsx`).

### 2.2 `GET {BASE_URL}/{id}.json` → full contract

Returns the **engine output** for one engagement. This is the big JSON described in § 3.

**Validation** (in `validateContract()`): the UI requires `engine_version`, `contract_id`, and `extraction.parties` (must be an array). Anything else is optional — the UI degrades gracefully.

### 2.3 (optional) `POST {BASE_URL}` for uploads

Today, user uploads are stored in localStorage under `fivani-uploaded-contracts`. To make uploads server-persisted, intercept `uploadContract()` in `contracts.ts` and replace the localStorage write with a `POST` call. The shape is:

```ts
POST {BASE_URL}
Body: <full Contract object>
Response: 200 + EngagementSummary
```

---

## 3 · The contract shape

Top-level shape (TypeScript at `src/types/contract.ts`):

```ts
interface Contract {
  // identity
  success: boolean;
  engine_version: string;       // "5.0.0"
  schema_version: string;       // "3.1.0"
  analyzed_at: string;          // ISO timestamp
  contract_id: string;          // stable id

  // is this even a contract?
  detection: Detection;

  // extracted facts (parties, money, deliverables, clauses, timeline)
  extraction: Extraction;

  // engine analysis (risks, recommendations) — optional
  analysis?: AnalysisSection;

  // engine intelligence (playbook, scores, cash flow, leverage) — optional
  intelligence?: IntelligenceSection;

  // workflow breakdown (phases × tasks × dependencies) — optional
  workflow?: WorkflowSection;

  // contract scores (0-100 across 6 dimensions) — optional
  scores?: ContractScores;
}
```

The four big sections — `extraction`, `analysis`, `intelligence`, `workflow` — are how the UI is organized. Each has a different purpose:

| Section | Purpose | Required? | Tab driven |
|---|---|---|---|
| `extraction` | What's literally in the contract | **Yes** | Reference |
| `analysis` | Engine's risk + recommendation read | No | Reference (clauses) |
| `intelligence` | Engine's playbook + insights | No | Plan, Playbook |
| `workflow` | Phase × task breakdown | No | Now, Timeline, Plan |

The UI never crashes when an optional section is missing — it just hides the surfaces that need it. That's important: a minimal engine output (just `extraction`) still produces a useful workspace.

### 3.1 `extraction` — the foundation

```ts
interface Extraction {
  parties: Party[];                      // required, non-empty
  financial: Financial;                  // required
  clauses: { clauses: Clause[]; ... };   // required
  obligations: ObligationsSection;       // required
  timeline?: Timeline;                   // optional (Chart tab needs this)
}
```

**`parties`** — every party with name, role, contact, signature. Roles `"Client"` and `"Service Provider"` are special — the UI keys off them.

**`financial`** — total value, currency, payment_schedule[], invoice_reference, payment_terms_note. Drives the hero number and the payment ladder.

**`clauses`** — every clause with type, title, content, source_excerpt, implications. Drives the Reference tab clauses grid.

**`obligations`** — `scope_of_work`, `deliverables[]`, `obligations[]` (RACI rows). Drives Reference tab and the bucket chips on Now.

**`timeline`** — milestones (start / delivery / milestone / payment) + phases. Drives the Gantt chart and EngagementStory.

### 3.2 `intelligence` — what makes Fivani feel smart

Every field below is **optional**; the surface that consumes it just hides if absent.

```ts
interface IntelligenceSection {
  executive_summary?: string;            // EngagementBrief card (right rail)
  contract_health?: ContractHealth;      // HealthDashboard scorecards
  cash_flow_analysis?: CashFlowAnalysis; // CashFlowChart on Timeline tab
  leverage_analysis?: LeverageAnalysis;  // LeverageTrajectory on Timeline tab
  phase_intelligence?: PhaseIntelligenceEntry[]; // PhaseDetailSheet "Intelligence" view
  contingency_playbook?: PlaybookScenario[];     // PlaybookHero + PlaybookScenarios
  bottlenecks?: Bottleneck[];            // OperationalRisks (Plan tab)
  early_warning_indicators?: EarlyWarningIndicator[];  // OperationalRisks
  critical_flags?: CriticalFlag[];       // CriticalFlagsBanner (lead variant on day-0)
  risk_mitigations?: RiskMitigation[];   // RiskMitigations (Playbook tab)
}
```

**`critical_flags`** is the highest-leverage field. It's what powers the "your contract has 2 issues you should know about" hero on the Now tab for in-progress engagements. Each flag must include `flag`, `description`, `action_required`, and `severity`. Only `CRITICAL` and `HIGH` severity flags surface in the lead banner.

**`contingency_playbook`** is the second-highest-leverage field. Each scenario is `{ scenario, likelihood, trigger, response_steps[], financial_impact? }`. The HIGH-likelihood ones surface as the "What if?" preview on Now and the featured card on Playbook.

### 3.3 `workflow` — the executable layer

```ts
interface WorkflowSection {
  phases?: WorkflowPhase[];              // PhaseList, EngagementStory, TasksOverview, search
  critical_path?: string[];              // Gantt highlights critical-path deliverables
  resource_requirements?: string[];      // ResourcesChecklist (Plan tab right rail)
  automation_opportunities?: AutomationOpportunities; // IntegrationsSheet notification points
}

interface WorkflowPhase {
  name: string;
  start_date: string;        // YYYY-MM-DD
  end_date: string | null;
  duration: string;          // "5 weeks", "2 hours"
  description?: string;
  tasks: WorkflowTask[];
}

interface WorkflowTask {
  name: string;
  duration: string;
  assignee: string;          // "Service Provider" | "Client" | free text
  deliverable_id: string | null;  // links to extraction.obligations.deliverables[].id
  dependencies: string[];    // task or deliverable ids
  basis: "extracted" | "inferred" | "suggested";
  basis_source: string | null;
}
```

**`workflow.phases`** is what powers the entire Now tab right rail (TasksOverview), the Engagement Story strip, the Phase List on Timeline, the per-phase push to PM tools, and the task-export feature. If you can populate only one optional section, populate this one.

---

## 4 · Field-to-component map

Where each engine field is read in the UI.

### Hero (top of every tab) · `src/features/workspace/Workspace.tsx`

| Engine field | Used for |
|---|---|
| `extraction.parties[role="Client"].name` | Client name in chip |
| `extraction.parties[role="Service Provider"].name` | Provider name in chip |
| `extraction.financial.total_value` | Headline number (in-progress / pre-signing) |
| `extraction.financial.currency` | Symbol formatting (₦/$/£) |
| `extraction.financial.invoice_reference` | "Invoice #X" chip |
| `extraction.timeline.milestones[type="delivery"].date` | D+N calculation |
| `extraction.timeline.start_date` | Phase derivation |
| `extraction.obligations.deliverables[0].name` | Project subtitle |

The hero **adapts** based on derived phase (`pre-signing` / `in-progress` / `post-delivery` / `closed`). Phase derivation is in `src/lib/status.ts:deriveEngagementPhase()`.

### Now tab (`PlanTab.tsx`)

| Component | Engine fields read | Notes |
|---|---|---|
| `CriticalFlagsBanner` | `intelligence.critical_flags` | Lead variant when phase ≠ post-delivery |
| `NextBestAction` | `extraction.timeline.milestones`, `extraction.financial.payment_schedule`, `extraction.parties` | Picks one action based on phase + milestone proximity |
| `PlaybookPreview` | `intelligence.contingency_playbook` | Surfaces highest-likelihood scenario |
| `TodayActions` | `extraction.financial`, `extraction.timeline.milestones`, `analysis.risks.risks` | Builds bucket chips Overdue/Today/Upcoming |
| `PaymentLadder` | `extraction.financial.payment_schedule`, `extraction.timeline.milestones` | Auto-sorts by due_date / trigger |
| `OperationalRisks` | `intelligence.bottlenecks`, `intelligence.early_warning_indicators` | Hidden post-delivery |
| `PhaseAside` (right rail) | `extraction.timeline.milestones`, `extraction.financial`, `analysis.risks.risks` | |
| `TasksOverview` (right rail) | `workflow.phases` | Per-phase progress bars |
| `EngagementBrief` (right rail) | `intelligence.executive_summary` | Collapsible |
| `ResourcesChecklist` (right rail) | `workflow.resource_requirements` | Auto-collapses when 100% secured |

### Timeline tab (`ChartTab.tsx`)

| Component | Engine fields read |
|---|---|
| `EngagementStory` | `workflow.phases`, `intelligence.phase_intelligence`, `extraction.financial` |
| `HealthDashboard` | `scores` |
| `CashFlowChart` | `intelligence.cash_flow_analysis` |
| `LeverageTrajectory` | `intelligence.leverage_analysis` |
| `Gantt` | `extraction.timeline`, `extraction.obligations.deliverables`, `workflow.phases`, `workflow.critical_path` |
| `PhaseList` | `workflow.phases`, `intelligence.phase_intelligence` |

### Playbook tab (`PlaybookTab.tsx`)

| Component | Engine fields read |
|---|---|
| `PlaybookHero` | `intelligence.contingency_playbook` |
| `PlaybookScenarios` | `intelligence.contingency_playbook` |
| `RiskMitigations` | `intelligence.risk_mitigations` |
| `SilenceLadder` | (synthetic — not engine-driven) |
| `TemplateLibrary` | `extraction.parties`, `extraction.financial.invoice_reference` (variable substitution) |

### Reference tab (`ContractTab.tsx`)

| Component | Engine fields read |
|---|---|
| `PartiesSection` | `extraction.parties` |
| `RaciMatrix` | `extraction.obligations.obligations`, `extraction.parties` |
| `DeliverablesSection` | `extraction.obligations.deliverables`, `extraction.timeline.milestones`, `extraction.obligations.scope_of_work` |
| `FinancialSection` | `extraction.financial` |
| `ClausesGrid` | `extraction.clauses.clauses` |
| `GovernanceFooter` | `extraction.clauses.governing_law`, `.jurisdiction`, `.dispute_resolution_method`, `extraction.financial` |
| `EngineFooter` | `engine_version`, `analyzed_at`, `confidence`, top-level metadata |

### Topbar (`Topbar.tsx`)

| Component | Engine fields read |
|---|---|
| `SearchCommand` | `extraction.parties`, `extraction.clauses.clauses`, `extraction.obligations.obligations`, `intelligence.contingency_playbook`, `workflow.phases.tasks` |
| `NotificationCenter` | (none — reads only the activity log) |
| `AccountMenu` | `extraction.parties[role="Service Provider"]` (for initials, name, email) |

### Dashboard sheet (`Dashboard.tsx`)

Aggregates across **every** engagement returned by `listEngagements()`. For each, it loads the full contract and reads:
- `extraction.financial.total_value`, `.currency`
- `extraction.financial.payment_schedule[].id`, `.amount_numeric` (cross-referenced with localStorage paid set)
- `extraction.timeline.milestones[type="delivery"].date`
- `extraction.timeline.start_date`

Multi-currency totals are grouped by `currency` (NGN totals never sum into USD totals).

---

## 5 · Derived / computed values

Several "obvious" UI values aren't in the engine output — they're derived. If you provide alternative engine output that doesn't map cleanly, these are the derivation points:

| Concept | Derived from | Where |
|---|---|---|
| Engagement phase (`pre-signing` / `in-progress` / `post-delivery` / `closed`) | `total_value`, `paidAmount`, `delivery.date`, `start_date` | `lib/status.ts:deriveEngagementPhase()` |
| D+N "days since delivery" | `today − delivery.date` | computed inline in Workspace, NextBestAction |
| "Outstanding" amount | `total_value − Σ paid amounts` | computed inline |
| Phase status (`done` / `active` / `upcoming`) | `phase.start_date`, `phase.end_date`, completion ticks | `PhaseDetailSheet.tsx:derivePhaseStatus()` |
| Tab counters (Now, Timeline, Playbook) | bottlenecks, completion state, scenarios | `features/workspace/tab-counts.ts` |
| Headline number on hero | phase + paid + total | `Workspace.tsx:pickHeadline()` |
| Adaptive CTA on hero | phase + dPlus | `Workspace.tsx:pickHeroAction()` |
| NextBestAction copy | phase + dPlus + next milestone | `NextBestAction.tsx:pickAction()` |

If your engine produces fields that already encode these (e.g. `engagement.phase: "post-delivery"` directly), you can short-circuit the derivation by extending the relevant helper.

---

## 6 · Client-only state (localStorage)

Anything the user does inside the workspace that mutates state lands in localStorage under a `fivani-*` namespace. The UI subscribes to writes via in-memory pub/sub (each module exports a `subscribe(listener)` function).

| Key | Module | What it stores |
|---|---|---|
| `fivani-uploaded-contracts` | `lib/api/contracts.ts` | `[{summary, contract}]` — engine outputs uploaded in-browser |
| `fivani-payments-paid` | `lib/api/payments.ts` | `["${contractId}:${paymentId}", ...]` — which payments are marked paid |
| `fivani-completion` | `lib/api/completion.ts` | `["${contractId}:phase:${i}", "${contractId}:phase:${i}:task:${j}", ...]` |
| `fivani-date-overrides` | `lib/api/dates.ts` | `{[contractId]: {[path]: newDate}}` — user-edited dates that override engine output |
| `fivani-criteria` | `lib/api/criteria.ts` | acceptance-criteria edits |
| `fivani-template-overrides` | `lib/api/templates.ts` | edits to email/letter templates |
| `fivani-resources-secured` | `lib/api/resources.ts` | resource-checklist tick state |
| `fivani-integrations` | `lib/api/integrations.ts` | `[{id, connectedAt, account}]` |
| `fivani-activity` | `lib/api/activity.ts` | `[ActivityEntry, ...]` (capped at 100) — paper-trail of every state-changing action |
| `fivani-activity-last-seen` | `features/notifications/NotificationCenter.tsx` | epoch ms of last bell-icon open (drives unread badge) |
| `fivani-preferences` | `lib/api/preferences.ts` | `{ defaultTab }` |
| `fivani-tab` | `features/workspace/types.ts` | last-active tab (drives "Last viewed" preference) |
| `fivani-selected-engagement` | `App.tsx` | last-selected engagement id |
| `fivani-coachmarks-completed` | `features/onboarding/CoachMarks.tsx` | `"1"` once the tour is dismissed |
| `fivani-engagement-closed-shown` | `features/celebration/EngagementClosedOverlay.tsx` | `[contractId, ...]` of engagements that already saw the close-out band |

### When you add a backend, what should server-persist?

Three tiers, in order of priority:

1. **Per-user, per-engagement, must round-trip**: payments paid, completion ticks, date overrides, criteria edits, template overrides, resources secured. These are real product data.
2. **Per-user, global, should round-trip**: preferences, integration connections.
3. **Per-user, global, fine to keep client-only**: activity-last-seen, tab/engagement selection, coachmarks completion, engagement-closed-shown.

The `subscribe(listener)` pattern in each API module is the place to swap a network write in. Every component reading the data already re-renders on the listener fire — the contract is just "tell us when it changed".

---

## 7 · Connecting a real backend · checklist

In order:

1. **Set the env vars.** In `.env.production` (or your deploy target):
   ```
   VITE_CONTRACTS_BASE_URL=https://api.fivani.example.com/v1/contracts
   VITE_MANIFEST_URL=https://api.fivani.example.com/v1/contracts/index
   ```
2. **Verify the manifest endpoint** returns `{ version: 1, contracts: [...] }` matching § 2.1. The id in each summary must match the contract URL filename (or the explicit `contractUrl`).
3. **Verify the contract endpoint** returns the full Contract JSON for a given id. Validation requires `engine_version`, `contract_id`, and `extraction.parties` (array). Everything else is graceful-degrade.
4. **Test with a minimal contract** (only `extraction`) to confirm the optional sections degrade. The Now tab should still render hero + tabs; the Playbook tab should show "no contingency scenarios" but still render the silence ladder.
5. **Wire authentication.** Today the `fetch()` calls in `contracts.ts` send no headers. Inject your auth header (Bearer token / cookie / etc.) at that call site — both for `listEngagements()` and `loadContract()`.
6. **Replace localStorage uploads with a POST.** In `uploadContract()`, swap the localStorage write for a `POST {BASE_URL}` call. Keep the response shape (`EngagementSummary`).
7. **Decide which client state should server-persist.** Move payments, completion, dates, criteria, templates, resources to server-side per-user storage. Keep tab/preferences/activity-last-seen client-side until you have multi-device users.
8. **Re-run analysis flow.** When the engine re-analyses a contract, the `contract_id` should remain stable. The UI keys all client state by `contract_id`, so a re-analysis surfaces fresh data without losing user ticks/payments/etc.

---

## 8 · A practical "minimum viable backend" example

The smallest backend that drives a useful workspace:

```
GET /api/contracts
{
  "version": 1,
  "contracts": [
    { "id": "abc-123", "label": "Acme × Studio North" }
  ]
}
```

```
GET /api/contracts/abc-123.json
{
  "engine_version": "5.0.0",
  "schema_version": "3.1.0",
  "analyzed_at": "2026-04-30T10:00:00Z",
  "contract_id": "abc-123",
  "success": true,
  "detection": { "is_contract": true, "confidence": 90, "document_type": "msa", "rejection_reason": null, "contract_elements_found": {} },
  "extraction": {
    "parties": [
      { "name": "Acme Inc.", "role": "Client", ... },
      { "name": "Studio North LLC", "role": "Service Provider", ... }
    ],
    "financial": {
      "total_value": 80000,
      "currency": "USD",
      "payment_schedule": [...],
      ...
    },
    "clauses": { "clauses": [...] },
    "obligations": { "scope_of_work": {...}, "deliverables": [...], "obligations": [...] },
    "timeline": { "start_date": "2026-04-08", "milestones": [...], "phases": [...] }
  }
}
```

This drives the **Now**, **Timeline**, and **Reference** tabs. The Playbook tab shows the silence ladder (synthetic) but skips PlaybookHero/Scenarios — the user sees a friendly empty state.

To unlock the full Now-tab day-0 experience (lead Critical Flags banner + PlaybookPreview), add:
- `intelligence.critical_flags`
- `intelligence.contingency_playbook`
- `intelligence.executive_summary`

To unlock TasksOverview + per-phase push to PM tools, add:
- `workflow.phases` (with `tasks[]`)
- `workflow.resource_requirements`

---

## 9 · How to tell when something's wrong

Symptoms and their data root causes:

| Symptom | Likely cause |
|---|---|
| Hero shows "Engagement value" forever, never "Outstanding" | Engine output missing `extraction.timeline.milestones[type="delivery"]` |
| `D+0` always, never increments | Same — needs a delivery milestone |
| Critical Flags banner never shows | `intelligence.critical_flags` is empty or all severities are LOW/MEDIUM |
| Playbook tab is mostly empty | `intelligence.contingency_playbook` is empty |
| TasksOverview shows "0 tasks across 0 phases" | `workflow.phases` is empty or absent |
| Engagement Story shows nothing | `workflow.phases` AND `intelligence.phase_intelligence` are both empty |
| Search palette returns no tasks | Same — needs `workflow.phases[i].tasks` |
| Dashboard sums currencies wrongly | (used to happen — fixed, totals are now grouped by `extraction.financial.currency`) |
| RACI matrix is missing rows | `extraction.obligations.obligations[].party` doesn't match a known role |
| Gantt chart pins overflow the chart edges | (used to happen — fixed by 4-day padding on each side) |

For anything else, open the React DevTools, find the component (each card has a `data-slot` attribute or the file name as the React component name), and inspect what fields it's receiving via props vs what it expected.

---

## 10 · Files of record

Authoritative places to look when something doesn't match this document:

| Topic | File |
|---|---|
| TypeScript shapes | `src/types/contract.ts` |
| Manifest + contract API | `src/lib/api/contracts.ts` |
| Phase / status derivation | `src/lib/status.ts` |
| Tab counters | `src/features/workspace/tab-counts.ts` |
| Date overrides hook | `src/lib/use-effective-contract.ts` |
| Format helpers | `src/lib/format.ts` |
| Demo manifest | `public/contracts/index.json` |
| Demo contracts | `public/contracts/fivani-israel.json`, `public/contracts/acme-studio.json` |

This document drifts when those files change. When you re-read this six months from now, treat the source files as truth.
