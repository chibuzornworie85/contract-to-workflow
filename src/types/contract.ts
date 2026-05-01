/**
 * Type definitions for the contract analysis engine output.
 * Mirrors the schema produced by engine v5.0.0 / schema v3.1.0.
 *
 * Only the fields the app currently consumes are typed precisely;
 * the rest are left as `unknown` so additions don't break builds.
 */

export type PartyRole = "Client" | "Service Provider" | (string & {});
export type EntityType = "individual" | "company" | (string & {});

export interface Party {
  name: string;
  role: PartyRole;
  email: string | null;
  phone: string | null;
  address: string | null;
  signatory: boolean;
  signature_date: string | null;
  authorized_signatory: string | null;
  entity_type: EntityType;
  source_excerpt: string;
}

export interface Clause {
  type: string;
  title: string;
  content: string;
  source_excerpt: string;
  implications: string;
}

export interface PaymentScheduleEntry {
  id: string;
  amount: string;
  amount_numeric: number;
  percentage: string;
  due_date: string | null;
  trigger: string;
  type: string;
  linked_deliverables: string[];
  source_excerpt: string;
  flags: string[];
}

export interface Financial {
  total_value: number | null;
  total_value_source: string | null;
  currency: string;
  currency_inferred: boolean;
  currency_source: string | null;
  payment_structure: string;
  payment_schedule: PaymentScheduleEntry[];
  payment_terms: unknown;
  payment_terms_note: string | null;
  payment_method: string;
  payment_details: Record<string, string | null> | null;
  late_penalties: unknown;
  late_penalties_source: unknown;
  expenses: unknown;
  invoice_reference: string | null;
  fee_structure_note: string | null;
}

export interface Detection {
  is_contract: boolean;
  confidence: number;
  document_type: string;
  rejection_reason: string | null;
  contract_elements_found: Record<string, boolean>;
}

export interface Obligation {
  party: PartyRole;
  obligation: string;
  deadline: string | null;
  consequences: string | null;
  source_excerpt?: string;
}

export interface Deliverable {
  id: string;
  name: string;
  description: string | null;
  acceptance_criteria: string | null;
  due_date: string | null;
  responsible_party: string;
  sequence_order?: number;
  linked_payment?: string | null;
  dependencies?: string[];
  source_excerpt?: string;
}

export interface ScopeOfWork {
  description: string;
  source_excerpt?: string;
}

export interface ObligationsSection {
  scope_of_work: ScopeOfWork;
  deliverables: Deliverable[];
  obligations: Obligation[];
}

export type MilestoneType = "start" | "delivery" | "milestone" | "payment" | (string & {});

export interface Milestone {
  id: string;
  name: string;
  date: string;
  date_source?: "explicit" | "inferred" | (string & {});
  source_excerpt?: string;
  description?: string;
  type: MilestoneType;
}

export interface Phase {
  name: string;
  start_date: string;
  end_date: string;
  duration: string;
  description?: string;
  source_excerpt?: string;
}

export interface Timeline {
  effective_date: string;
  start_date: string;
  end_date: string | null;
  duration: string;
  duration_note?: string;
  renewal_terms: unknown;
  milestones: Milestone[];
  phases: Phase[];
}

export interface Extraction {
  parties: Party[];
  financial: Financial;
  clauses: {
    clauses: Clause[];
    governing_law?: string;
    governing_law_source?: string;
    jurisdiction?: string;
    dispute_resolution_method?: string;
  };
  obligations: ObligationsSection;
  /** Other extraction fields are present but not yet typed precisely. */
  [key: string]: unknown;
}

export interface ContractWithTimeline extends Contract {
  extraction: Extraction & { timeline?: Timeline };
}

/* ── analysis: risks + recommendations ────────────────────────── */

export type RiskSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | (string & {});
export type RiskCategory = "FINANCIAL" | "OPERATIONAL" | "LEGAL" | (string & {});
export type Confidence = "HIGH" | "MEDIUM" | "LOW" | (string & {});

export interface GroundedIn {
  extraction_path?: string;
  extracted_value?: string;
  source_excerpt?: string;
}

export interface Risk {
  category: RiskCategory;
  severity: RiskSeverity;
  confidence: Confidence;
  title: string;
  description: string;
  grounded_in?: GroundedIn;
  potential_impact?: string;
}

export interface RiskSummary {
  total_risks: number;
  critical_risks: number;
  high_risks: number;
  medium_risks: number;
  low_risks: number;
  overall_risk_level: RiskSeverity;
}

export interface RisksSection {
  perspective: string;
  risks: Risk[];
  risk_summary: RiskSummary;
}

export interface AlternativeOption {
  option: string;
  pros: string;
  cons: string;
}

export interface ProposedChange {
  issue: string;
  current_language: string;
  current_language_source?: string;
  proposed_change: string;
  alternative_options?: AlternativeOption[];
  rationale: string;
  priority?: "MUST" | "HIGH" | "MEDIUM" | "LOW" | (string & {});
  grounded_in?: {
    risk_references?: string[];
    protection_references?: string[];
  };
}

export interface RecommendationsSection {
  input_completeness?: unknown;
  must_have_changes: ProposedChange[];
  important_changes: ProposedChange[];
  negotiation_strategy?: string;
  overall_recommendation?: string;
  recommendation_confidence?: Confidence;
}

export interface AnalysisSection {
  risks: RisksSection;
  missing_protections?: unknown;
  recommendations: RecommendationsSection;
}

/* ── intelligence: contingency playbook + others ──────────────── */

export interface PlaybookScenario {
  scenario: string;
  likelihood: "HIGH" | "MEDIUM" | "LOW" | (string & {});
  trigger: string;
  response_steps: string[];
  financial_impact?: string;
}

/* ── workflow: 5-phase breakdown with tasks ──────────────────── */

export interface WorkflowTask {
  name: string;
  duration: string;
  assignee: string;
  deliverable_id: string | null;
  dependencies: string[];
  basis: "extracted" | "inferred" | "suggested" | (string & {});
  basis_source: string | null;
}

export interface WorkflowPhase {
  name: string;
  start_date: string;
  end_date: string | null;
  duration: string;
  description?: string;
  tasks: WorkflowTask[];
}

/* ── intelligence: bottlenecks, early warnings, scores ───────── */

export interface Bottleneck {
  location: string;
  description: string;
  impact: string;
  trigger_signal?: string;
  mitigation?: string;
}

export interface EarlyWarningIndicator {
  signal: string;
  what_it_means: string;
  recommended_action: string;
}

export interface ContractScores {
  overall_score: number;
  risk_score: number;
  protection_score: number;
  financial_clarity_score: number;
  timeline_clarity_score: number;
  obligation_clarity_score: number;
  scoring_notes?: string;
}

export interface ContractHealth {
  overall_score: number;
  legal_framework_score: number;
  operational_clarity_score: number;
  financial_protection_score: number;
  summary?: string;
}

/* ── intelligence.cash_flow_analysis ─────────────────────────── */

export interface CashFlowEvent {
  event: string;
  amount: number;
  /** ISO date or a free-text label like "Unknown — payment term undefined". */
  timing: string;
  cumulative_paid: number;
  cumulative_work_value: number;
  exposure: number;
  note?: string;
}

export interface CashFlowAnalysis {
  total_contract_value: number;
  currency: string;
  payment_events: CashFlowEvent[];
  max_exposure?: { amount: number; occurs_at?: string; note?: string };
  cash_flow_risk_level?: string;
  recommendation?: string;
}

/* ── intelligence.leverage_analysis ──────────────────────────── */

export type LeverageLevel = "HIGH" | "MEDIUM-HIGH" | "MEDIUM" | "LOW" | (string & {});

export interface LeveragePoint {
  phase: string;
  leverage: LeverageLevel;
  reason: string;
  action: string;
}

export interface LeverageAnalysis {
  description?: string;
  leverage_points: LeveragePoint[];
}

/* ── intelligence.phase_intelligence ─────────────────────────── */

export interface PhaseIntelligenceEntry {
  phase: string;
  week: string;
  key_risks: string[];
  key_actions: string[];
  payment_status: string;
  leverage_position: string;
}

/* ── intelligence.critical_flags ─────────────────────────────── */

export interface CriticalFlag {
  flag: string;
  field?: string;
  description: string;
  action_required: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | (string & {});
}

/* ── intelligence.risk_mitigations ───────────────────────────── */

export interface RiskMitigation {
  risk_title: string;
  risk_severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | (string & {});
  mitigation_strategy: string;
  fallback_if_not_negotiated?: string;
}

/* ── workflow.automation_opportunities ───────────────────────── */

export interface NotificationPoint {
  event: string;
  date: string;
  notify: string[];
  basis?: "extracted" | "inferred" | "suggested" | (string & {});
}

export interface AutomationOpportunities {
  recurring_tasks?: unknown[];
  notification_points?: NotificationPoint[];
}

export interface Contract {
  success: boolean;
  engine_version: string;
  schema_version: string;
  analyzed_at: string;
  contract_id: string;
  detection: Detection;
  extraction: Extraction;
  analysis?: AnalysisSection;
  intelligence?: {
    contingency_playbook?: PlaybookScenario[];
    bottlenecks?: Bottleneck[];
    early_warning_indicators?: EarlyWarningIndicator[];
    contract_health?: ContractHealth;
    cash_flow_analysis?: CashFlowAnalysis;
    leverage_analysis?: LeverageAnalysis;
    phase_intelligence?: PhaseIntelligenceEntry[];
    critical_flags?: CriticalFlag[];
    risk_mitigations?: RiskMitigation[];
    executive_summary?: string;
    [key: string]: unknown;
  };
  workflow?: {
    phases?: WorkflowPhase[];
    automation_opportunities?: AutomationOpportunities;
    /** Deliverable IDs on the critical path. */
    critical_path?: string[];
    critical_path_basis?: "extracted" | "inferred" | "suggested" | (string & {});
    /** Free-text strings — what the provider needs to execute. */
    resource_requirements?: string[];
    [key: string]: unknown;
  };
  scores?: ContractScores;
  /** timeline, _grounding_metadata, etc. */
  [key: string]: unknown;
}
