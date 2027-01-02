// Types mirroring the API contract in TECH_DOCS §6 (and the intake-parser plan in §1a).
// The eventual real backend must satisfy these shapes so swapping the mock API for the
// live one is a drop-in change, not a rebuild (prompt §10.7).
import type { GoalTag } from './goals';

export type EvidenceTier = 'A' | 'B' | 'C' | 'D';

// ---- Intake parsing (TECH_DOCS §1a) -----------------------------------------
// An LLM extracts candidate compound + dose + price from the free-text field and
// fuzzy/semantic-matches against compounds.canonical_name / aliases. Each match
// carries a confidence; low-confidence matches are surfaced for user confirmation.
export type MatchConfidence = 'high' | 'low' | 'unmatched';

/**
 * How complete the dose is — INDEPENDENT of MatchConfidence (CLAIMS_COMPLIANCE §4b).
 * Mirrors backend/src/intake-parser/types.ts.
 *   explicit — the user supplied a unit.
 *   assumed  — a bare number resolved via the compound's stored default unit. Must be shown.
 *   missing  — no number, or no default unit available. Nothing is invented.
 *   unclear  — a number, but not what it comes to per day. The user is asked.
 */
export type DoseState = 'explicit' | 'assumed' | 'missing' | 'unclear';

/** What a mineral dose counts (§4g). Only "elemental" can be compared with studies. */
export type DoseBasis = 'elemental' | 'compound' | 'unsure';

export interface ExtractedItem {
  /** Client-side id for list editing; not a DB id. */
  clientId: string;
  /** Raw span the user typed that produced this candidate. */
  rawText: string;
  /** Canonical compound name the extractor matched to, if any. */
  canonicalName: string | null;
  /** Matched compound_id from the compounds table, if resolved. */
  compoundId: string | null;
  /** Per day. */
  dose: { amount: number; unit: string } | null;
  deliveryFormat: DeliveryFormat | null;
  /** Approx price paid per month, if the user supplied it. */
  monthlyPrice: number | null;
  /** Whether the compound was recognized. Says nothing about the dose. */
  confidence: MatchConfidence;
  /** Whether the dose is complete. Says nothing about the match. */
  doseState: DoseState;
  /** §4g: ask what this dose counts. Absent from older backends, which means do not ask. */
  asksElemental?: boolean;
  /** The user's answer. Cleared whenever the dose or the compound changes. */
  doseBasis?: DoseBasis | null;
  /** The user said yes to an uncertain match. Until then the item is not sent as that compound. */
  matchConfirmed?: boolean;
  /** True when the user (not the extractor) created or edited this row. */
  userEdited?: boolean;
  /**
   * True when the name was changed and has not been matched again yet. The compound id belongs to
   * the OLD name at that point, so it is cleared: scoring it would score what the user just said
   * they do not take.
   */
  needsMatch?: boolean;
}

export type DeliveryFormat =
  | 'standard_capsule'
  | 'liposomal'
  | 'sublingual'
  | 'powder'
  | 'injectable';

// ---- Assessment intake payload (POST /assessment) ---------------------------
export interface AssessmentPayload {
  stack_items: Array<{
    compound_id: string | null;
    canonical_name: string | null;
    dose: { amount: number; unit: string } | null;
    delivery_format: DeliveryFormat | null;
    monthly_price: number | null;
    dose_basis: DoseBasis | null;
  }>;
  user_profile: {
    /** A canonical goal tag (lib/goals.ts) or null — NEVER a display label. */
    priority_goal: GoalTag | null;
    routine: { diet: string | null; activity: string | null; sleep: string | null };
    monthly_spend: { low: number; high: number } | null;
    audit_focus: string | null;
    safety_flag: 'yes' | 'no' | 'prefer_not_to_say' | null;
  };
}

/** Two different compounds that feed the same pathway. Finished, approved sentences (§9). */
export interface PathwayOverlap {
  heading: string;
  body: string;
  source_ids: string[];
}

// ---- GET /assessment/{id}/preview -------------------------------------------
export interface RecognizedCompound {
  compound_id: string;
  canonical_name: string;
  /**
   * NULL for a recognized-but-unreviewed compound (CLAIMS_COMPLIANCE §4e): no scoring
   * parameter, therefore no Evidence Tier. §4e forbids "a default or placeholder grade of any
   * kind", so this is nullable rather than a letter with a fallback — the null is what makes
   * every consumer confront it. The UI renders the "Not yet reviewed" badge instead of a tier.
   */
  evidence_tier: EvidenceTier | null;
  /** CLAIMS_COMPLIANCE §4c disclosure, or null when the outcome matched. */
  outcome_mismatch_note: string | null;
  /** §4h: says "no effect" beside the tier. Absent from older backends. */
  finding_note?: string | null;
}

export interface OverlapFlag {
  shared_ingredient: string;
  product_count: number;
  approx_monthly_cost: number | null;
}

// State A vs State B (prompt §5) is expressed by `sufficient_for_scoring`.
export interface PreviewResponse {
  sufficient_for_scoring: boolean;
  /**
   * The one input whose absence keeps the score from showing, or null when it shows:
   *   review — nothing recognized has been reviewed; no input would change that.
   *   dose   — a reviewed compound is present, but none has a usable dose.
   *   spend  — only the spend is missing.
   * Decided by the backend, which knows which compounds are reviewed. This page does not.
   */
  blocked_by: 'review' | 'dose' | 'spend' | null;
  /** Different compounds on one pathway. Absent from a backend older than 2027-01-01. */
  pathway_overlaps?: PathwayOverlap[];
  /** §4g: a mineral left out of the score. Absent from older backends. */
  dose_notice?: { heading: string; body: string } | null;
  recognized_compounds: RecognizedCompound[];
  evidence_tier_summary: Record<EvidenceTier, number>;
  overlap_flags: OverlapFlag[];
  /**
   * §4e: how many of the user's compounds the Spend Efficiency Index covers. NULL when it
   * covers all of them — §4e requires the statement only where a compound is EXCLUDED, so
   * rendering it unconditionally would raise a doubt that does not exist.
   */
  coverage_note: string | null;
  /** Says that a monthly range stood in for missing prices. Null when none was needed. */
  spend_share_note: string | null;
  /**
   * Present ONLY when sufficient_for_scoring is true. Never fabricate these in
   * State B — the UI must not imply a calculated financial number exists.
   */
  spend_efficiency_index: number | null;
  /**
   * §4f: why the score is what it is, keyed on the constraint that actually bound it. Rendered
   * by the backend under the claim guard — a component must not choose between the sentences.
   */
  interpretation_note: string | null;
  estimated_annual_waste: { low: number; high: number } | null;
  /** Built from a CLAIMS_COMPLIANCE §9 template — never freehand text. */
  headline_finding: string;
  /** One or two dose-vs-range comparisons, Tier A/B only (prompt §5 State A). */
  dose_comparisons: DoseComparison[];
}

export interface DoseComparison {
  compound: string;
  evidence_tier: EvidenceTier;
  user_dose: { amount: number; unit: string };
  studied_range: { low: number; high: number; unit: string };
  percent_delta: number; // signed; negative = below the range we compare with
  /** §4d: a reviewed study used this dose. Absent from older backends. */
  studied_doses_note?: string | null;
  /** §4d: several products were added up. */
  combined_note?: string | null;
  source_short_name: string;
  /** CLAIMS_COMPLIANCE §4c disclosure, or null when the outcome matched. */
  outcome_mismatch_note: string | null;
  /** §9: a condition of the trials the reader needs. Absent from older backends. */
  study_context_note?: string | null;
  /** §4g: the total is above a published upper limit. Absent from older backends. */
  limit_note?: { text: string; source: { label: string; url: string | null } } | null;
}

// ---- GET /assessment/{id}/report --------------------------------------------
export interface EvidenceMeta {
  evidence_tier: EvidenceTier;
  tier_rationale: string;
  last_reviewed: string; // ISO date
  reviewer_name: string;
  source_ids: string[];
  /** The papers, named and linked. Absent from older backends. */
  sources?: Array<{ label: string; url: string | null }>;
  /** CLAIMS_COMPLIANCE §4c disclosure, or null when the outcome matched. */
  outcome_mismatch_note: string | null;
  /** §9: a condition of the trials the reader needs. Absent from older backends. */
  study_context_note?: string | null;
  /** §4g: the total is above a published upper limit. Absent from older backends. */
  limit_note?: { text: string; source: { label: string; url: string | null } } | null;
}

// ---- Article cross-links (firewalled article-engine output) -----------------
// Placement is a compliance boundary, not a style choice (CLAIMS_COMPLIANCE §6 extension,
// applied in BRAND_GUIDELINES §8):
//   educational → anywhere, incl. Stop/Keep rows and Evidence Tier content. No disclosure.
//   roundup     → Start section ONLY, with per-link disclosure.
//   hub pages   → general placement only, never a per-compound slot.
// Every href is absolute on thrivetrilogy.com (a different subdomain from this app), so links
// render with target="_blank" rel="noopener noreferrer".
export interface ArticleLink {
  title: string;
  href: string;
  /** Marks the best Stop/Keep-row candidate for a compound; not used for rendering order. */
  primary?: boolean;
}

export interface ArticleGroup {
  compound_id: string;
  compound: string;
  articles: ArticleLink[];
}

export interface HubPage {
  title: string;
  href: string;
  relevance: string;
}

export interface ArticleLinks {
  /** Educational, per compound — safe to render anywhere in the Report. */
  related_reading: ArticleGroup[];
  /** Roundups, per compound — Start section ONLY, per-link disclosure required. */
  start_roundups: ArticleGroup[];
  /** General pillar pages — never rendered inside a per-compound slot. */
  hubs: HubPage[];
  /** compound_id → the single educational "Learn more" link for that compound's row. */
  learn_more: Record<string, ArticleLink>;
}

export interface StopRow extends EvidenceMeta {
  compound: string;
  reason: string;
  /** Null when the user gave no price for this item. */
  est_monthly_waste: number | null;
  /** Educational further-reading link. Never a roundup (CLAIMS_COMPLIANCE §6). */
  learn_more?: ArticleLink;
}

/**
 * CLAIMS_COMPLIANCE §4d — the compound is supported, the amount is not the amount studied.
 * Carries `monthly_cost`, not a waste figure: the section says the compound is worth keeping,
 * so labelling its spend "waste" on the row would contradict the section it sits in. The
 * shortfall still counts toward Estimated Annual Waste, shown at the top of the report.
 */
export interface AdjustRow extends EvidenceMeta {
  compound: string;
  reason: string;
  /** Null when the user gave no price for this item. */
  monthly_cost: number | null;
  /** Educational further-reading link. Never a roundup (CLAIMS_COMPLIANCE §6). */
  learn_more?: ArticleLink;
}

export interface KeepRow extends EvidenceMeta {
  compound: string;
  note: string;
  /** Null when the user gave no price for this item. */
  monthly_cost: number | null;
  /** Educational further-reading link. Never a roundup (CLAIMS_COMPLIANCE §6). */
  learn_more?: ArticleLink;
}

export interface StartRow extends EvidenceMeta {
  compound: string;
  reason: string;
  /** Affiliate link is optional; when present the UI MUST render per-link disclosure. */
  affiliate_link?: { href: string; label: string } | null;
  /** Educational article link — rendered with its disclosure (CLAIMS_COMPLIANCE §6). */
  educational_link?: { href: string; label: string } | null;
}

// ---- Affiliate "Start" section (firewalled affiliate-engine output) ---------
export interface StartProduct {
  brand: string;
  product: string;
  href: string; // existing thrivetrilogy.com /go/ cloaked redirect — used verbatim
}
// Tier 1: an evidence-reviewed compound in the stack + its product options. The tier reflects
// the COMPOUND (already established), never the product/brand.
export interface StartTier1Group {
  compound_id: string;
  compound: string;
  evidence_tier: EvidenceTier;
  products: StartProduct[];
}
// Tier 2: "Also available" — NOT evidence-scored, no tier badge.
export interface StartTier2Item extends StartProduct {
  category: string;
}
// Tier 3: a bundle relevant to the stack; not evidence-scored, contents noted for relevance.
export interface StartBundle extends StartProduct {
  contains: string;
  /** §4e: names of bundle contents this app has not evidence-reviewed. */
  unreviewed_names: string[];
  /** §4e disclosure sentence, or null when every content is reviewed. */
  unreviewed_note: string | null;
}
export interface StartSectionData {
  tier1: StartTier1Group[];
  tier2: StartTier2Item[];
  tier3: StartBundle[];
}

/** A nutrient whose trials found no effect of taking extra (§4h). Not scored, not an action. */
export interface NoEffectEntry {
  compound_id: string;
  compound: string;
  finding: string;
  context: string;
  reference: { label: string; url: string | null };
  limit_note: EvidenceMeta['limit_note'];
  monthly_cost: number | null;
  evidence_tier: EvidenceTier;
  tier_rationale: string;
  last_reviewed: string;
  reviewer_name: string;
  sources: NonNullable<EvidenceMeta['sources']>;
}

export interface ReportResponse {
  /** Spend Efficiency Index, 0–100. NULL when nothing was scored — which is not a score of 0. */
  composite_score: number | null;
  /** What the backend is set up to send. Absent from a backend older than 2027-01-01. */
  email_options?: { copy: boolean; updates: boolean };
  /** Why there is no score. Null whenever there is one. */
  not_scored_note: string | null;
  /** An "avoid" interaction between two compounds in the stack. */
  safety_flag: boolean | null;
  /** Different compounds on one pathway. Absent from a backend older than 2027-01-01. */
  pathway_overlaps?: PathwayOverlap[];
  /** §4g: a mineral left out of the score. Absent from older backends. */
  dose_notice?: { heading: string; body: string } | null;
  /** Shown when the user said they take a medication or have a condition. */
  clinician_note: { heading: string; body: string } | null;
  stop: StopRow[];
  /** §4d, rendered BETWEEN Stop and Keep. */
  adjust: AdjustRow[];
  keep: KeepRow[];
  /** Legacy per-compound start rows (unused; superseded by start_section). */
  start: StartRow[];
  /** Affiliate Start section — Tier 1/2/3 products. */
  start_section: StartSectionData;
  /** Article cross-links — educational (anywhere), roundups (Start only), hubs (general). */
  article_links: ArticleLinks;
  /** §4h: nutrients whose trials found no effect. Absent from older backends. */
  no_effect?: { heading: string; description: string; items: NoEffectEntry[] };
  /**
   * §4e — compounds the registry recognises and the evidence review has not reached. A plain
   * list, NOT a fourth action section: Stop, Adjust and Keep each assert something about the
   * evidence, and §4e is explicit that "absence of review is not a finding, and must never be
   * rendered as one". Heading and description are founder-approved copy carried from the
   * backend so the wording lives in one place.
   */
  not_yet_reviewed: NotYetReviewed;
  /** NULL when nothing was scored or the spend is unknown — which is not $0 of waste. */
  total_estimated_annual_waste: { low: number; high: number } | null;
  /** Says that a monthly range stood in for missing prices. Null when none was needed. */
  spend_share_note: string | null;
  /** §4f interpretation of the composite, keyed on the binding constraint. */
  interpretation_note: string | null;
  /** §4e coverage statement, or null when the score covers every compound entered. */
  coverage_note: string | null;
}

export interface NotYetReviewed {
  heading: string;
  description: string;
  compounds: Array<{ compound_id: string; compound: string }>;
}
