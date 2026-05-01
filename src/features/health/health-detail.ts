import type {
  Contract,
  ContractScores,
  CriticalFlag,
  ProposedChange,
  Risk,
} from "@/types/contract";

/* ── public types ───────────────────────────────────────────────── */

export type ScoreKey = keyof Omit<ContractScores, "scoring_notes">;

export type Verdict = "strong" | "solid" | "acceptable" | "risky";

export interface VerdictDescriptor {
  key: Verdict;
  label: string;
  /** Tailwind colour token to tint the badge / number with. */
  variant: "success" | "brand" | "caution" | "danger";
  /** One-liner shown next to the verdict. */
  subhead: string;
}

export interface ScoreDetail {
  key: ScoreKey;
  label: string;
  /** What the score measures, in plain language. */
  what_it_measures: string;
  /** Engine risks that pulled this score down. */
  contributing_risks: Risk[];
  /** Recommendations that would lift this score. */
  improving_recommendations: ProposedChange[];
  /** Critical flags relevant to this dimension. */
  flags: CriticalFlag[];
  /** Suggested tab + section anchor to jump to. */
  jumpTo?: { tab: "contract" | "plan" | "chart" | "playbook"; anchor?: string };
}

/* ── verdict from overall score ─────────────────────────────────── */

export function verdictForScore(overall: number): VerdictDescriptor {
  if (overall >= 80) {
    return {
      key: "strong",
      label: "Strong contract",
      variant: "success",
      subhead: "Well-structured. Few changes needed.",
    };
  }
  if (overall >= 65) {
    return {
      key: "solid",
      label: "Solid",
      variant: "brand",
      subhead: "Good foundations. A few items to tighten.",
    };
  }
  if (overall >= 45) {
    return {
      key: "acceptable",
      label: "Acceptable with caveats",
      variant: "caution",
      subhead: "Workable, but several gaps could bite.",
    };
  }
  return {
    key: "risky",
    label: "Risky — fix before signing",
    variant: "danger",
    subhead: "Material gaps that need negotiation.",
  };
}

/* ── score → contributing data mapper ──────────────────────────── */

/**
 * For each score dimension, find the engine signals that explain the number.
 * This is the bridge between the abstract gauge and the concrete artifacts
 * (risks, recommendations, flags) the user can act on.
 */
export function buildScoreDetail(
  contract: Contract,
  key: ScoreKey,
): ScoreDetail {
  const risks = contract.analysis?.risks?.risks ?? [];
  const must = contract.analysis?.recommendations?.must_have_changes ?? [];
  const important = contract.analysis?.recommendations?.important_changes ?? [];
  const flags = contract.intelligence?.critical_flags ?? [];

  // Each score dimension picks recommendations whose `issue` text mentions
  // its topic. We test against both `issue` and `proposed_change` so terms
  // like "late payment" or "termination" find recs even when the headline
  // doesn't include the exact keyword.
  const recMatches = (r: ProposedChange, re: RegExp): boolean =>
    re.test(r.issue) || re.test(r.proposed_change ?? "");

  const meta: Record<
    ScoreKey,
    Pick<ScoreDetail, "label" | "what_it_measures" | "jumpTo"> & {
      categoryFilter?: (r: Risk) => boolean;
      flagFilter?: (f: CriticalFlag) => boolean;
      recFilter?: (r: ProposedChange) => boolean;
    }
  > = {
    overall_score: {
      label: "Overall",
      what_it_measures:
        "Composite read across risk, protection, and clarity. Best treated as a single-glance health number — drill into the other gauges for what to fix.",
      jumpTo: { tab: "contract" },
    },
    risk_score: {
      label: "Risk",
      what_it_measures:
        "How much of the contract is exposed to financial, operational, or legal hazards. Lower numbers = more risk.",
      categoryFilter: () => true,
      flagFilter: (f) => /risk|expos/i.test(f.flag),
      // For risk_score, surface MUST recommendations regardless of topic —
      // they're the engine's "fix this first" list.
      recFilter: () => true,
      jumpTo: { tab: "playbook" },
    },
    protection_score: {
      label: "Protection",
      what_it_measures:
        "How well the contract protects you (payment terms, IP, kill fees, liability caps, dispute paths). Lower = more gaps to negotiate.",
      categoryFilter: (r) => r.category === "LEGAL" || r.category === "FINANCIAL",
      recFilter: (r) =>
        recMatches(
          r,
          /protection|liability|cap|kill[- ]fee|terminat|ip\b|intellectual property|dispute|warrant|indemn/i,
        ),
      jumpTo: { tab: "contract", anchor: "clauses" },
    },
    financial_clarity_score: {
      label: "Financial clarity",
      what_it_measures:
        "How explicit the money terms are: total value, payment cadence, late penalties, currency, expenses. Lower = ambiguity that becomes a dispute.",
      categoryFilter: (r) => r.category === "FINANCIAL",
      flagFilter: (f) =>
        /payment|invoice|fee|currency|amount|late|deposit/i.test(f.flag) ||
        /payment|invoice|currency|amount|fee/i.test(f.description),
      recFilter: (r) =>
        recMatches(
          r,
          /payment|invoice|fee|currency|amount|late|deposit|interest|pro[- ]rata|tax/i,
        ),
      jumpTo: { tab: "contract", anchor: "financial" },
    },
    timeline_clarity_score: {
      label: "Timeline clarity",
      what_it_measures:
        "How well the contract specifies dates, milestones, deliverable deadlines, and acceptance windows. Lower = scope-and-schedule slip.",
      categoryFilter: (r) =>
        r.category === "OPERATIONAL" && /date|deadline|timeline|schedule/i.test(r.title),
      flagFilter: (f) => /date|deadline|timeline|schedule|window|day/i.test(f.flag) || /date|deadline|window|day/i.test(f.description),
      recFilter: (r) =>
        recMatches(r, /date|deadline|timeline|schedule|window|day|milestone/i),
      jumpTo: { tab: "chart" },
    },
    obligation_clarity_score: {
      label: "Obligation clarity",
      what_it_measures:
        "Whether each party knows what they owe and when. Lower = RACI confusion + unmet expectations.",
      categoryFilter: (r) => r.category === "OPERATIONAL" && !/timeline|date|schedule/i.test(r.title),
      flagFilter: (f) => /obligation|deliverable|scope|responsib|raci|owner/i.test(f.flag) || /obligation|deliverable|scope|responsib/i.test(f.description),
      recFilter: (r) =>
        recMatches(
          r,
          /obligation|deliverable|scope|responsib|raci|owner|acceptance|criteria|revision/i,
        ),
      jumpTo: { tab: "contract", anchor: "responsibilities" },
    },
  };

  const m = meta[key];
  const filtered_risks = m.categoryFilter
    ? risks.filter((r) => m.categoryFilter!(r))
    : [];
  const high_risks = filtered_risks.filter(
    (r) => r.severity === "CRITICAL" || r.severity === "HIGH",
  );
  const filtered_flags = m.flagFilter
    ? flags.filter((f) => m.flagFilter!(f))
    : [];
  // Recs pool: for `overall_score` use must_have first (those are the engine's
  // "fix these first" priorities). For everything else, merge both arrays
  // and let the dimension's recFilter pick relevant ones.
  const recs_pool =
    key === "overall_score" ? [...must, ...important] : [...must, ...important];
  const filtered_recs = m.recFilter
    ? recs_pool.filter((r) => m.recFilter!(r))
    : [];

  return {
    key,
    label: m.label,
    what_it_measures: m.what_it_measures,
    contributing_risks: high_risks.slice(0, 5),
    improving_recommendations: filtered_recs.slice(0, 3),
    flags: filtered_flags.slice(0, 3),
    jumpTo: m.jumpTo,
  };
}

/* ── tone helpers ──────────────────────────────────────────────── */

export function toneForScore(value: number): {
  bar: string;
  text: string;
  label: string;
} {
  if (value >= 70) {
    return { bar: "bg-success-500", text: "text-success-500", label: "Healthy" };
  }
  if (value >= 50) {
    return { bar: "bg-brand-500", text: "text-brand-700", label: "OK" };
  }
  if (value >= 30) {
    return { bar: "bg-caution-500", text: "text-caution-700", label: "Watch" };
  }
  return { bar: "bg-danger-500", text: "text-danger-500", label: "Weak" };
}
