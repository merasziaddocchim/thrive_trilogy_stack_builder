// Build the TECH_DOCS §6 API response shapes (preview + report) from scoring-engine output.
// Pure and testable — no DB, no I/O. Every stop/keep claim object is passed through the
// claim-guard (CLAIMS §4) before it leaves here, and all finding text comes from the §9
// claim templates (never freehand).
//
// SECTION ROUTING is no longer decided here. It is CLAIMS_COMPLIANCE §4d, implemented once in
// compliance/finding-routing.ts, because which section a finding lands in is itself a claim.
// The heuristic this file used to carry ("Stop = redundant/underdosed/unverifiable") was the
// flagged placeholder §4d replaces: it had no Adjust, so an underdosed Tier A compound and a
// well-dosed Tier C compound both landed in Stop. "Start" (new-compound suggestions +
// affiliate links) remains intentionally EMPTY in the legacy `start` field: it is the job of
// the separate recommendation/affiliate layer (firewalled from scoring), returned as
// `start_section` and untouched by this change.
import { assertClaimCompliant } from '../../compliance/claim-guard.js';
import {
  tierLetter,
  recognizedSummaryWithUnreviewed,
  recognizedSummaryNoneReviewed,
  coverageSentenceFor,
  scoreInterpretation,
  bundleUnreviewedNote,
  nothingScoredNote,
  spendShareNote,
  clinicianNote,
  type ScoreConstraints,
  NOT_YET_REVIEWED_HEADING,
  NOT_YET_REVIEWED_DESCRIPTION,
  NO_EFFECT_HEADING,
  NO_EFFECT_DESCRIPTION,
  NO_EFFECT_NOT_SCORED,
  doseComparison,
  withinRangeNote,
  studiedDosesNote,
  extraProductNote,
  noStudiedRangeNote,
  redundancyFlag,
  recognizedSummary,
  type TierLetter,
} from '../../compliance/claim-templates.js';
import { routeFinding, type FindingSection } from '../../compliance/finding-routing.js';
import { studyContextNote } from '../../compliance/study-context.js';
import type { SourceLink } from '../../compliance/source-links.js';
import type { SafetyNotes } from '../../compliance/safety-notes.js';
import type { NoEffectText } from '../../compliance/no-effect.js';
import { EVIDENCE_CEILINGS } from '../../scoring-engine/constants.js';
import type { ScoredCompoundInput, CompoundSubScore, StackScoreResult } from '../../scoring-engine/index.js';
import type { EvidenceDirection } from '../../db/schema.js';
import type { ResolvedEvidence, SafetyAnswer } from './assessment-service.js';
// Type-only import — the Start section is COMPUTED by the affiliate-engine in assessment-service
// and passed in; report-builder only places it into the response shape (no affiliate logic here).
import type { StartSection, StartBundle } from '../../affiliate-engine/index.js';
// Same arrangement for article links: COMPUTED by the firewalled article-engine in
// assessment-service and passed in. report-builder only places them — it attaches the
// per-compound educational "Learn more" link to Stop/Keep rows (allowed anywhere; the frontend
// adds the disclosure, CLAIMS §6) and carries the rest through. Roundups are never touched here: they belong
// to the Start section only, which is exactly the placement rule this file must not break.
import type { ArticleLinks, Article } from '../../article-engine/index.js';
import type { PathwayOverlap } from './pathway-overlap.js';

// The best ceiling any tier can have. Read from the locked constants (TECH_DOCS §2) rather than
// written as 100, so a future ceiling change cannot silently make "evidence caps this" false.
const MAX_EVIDENCE_CEILING = Math.max(...Object.values(EVIDENCE_CEILINGS));

/** §4h: a nutrient whose trials found no effect, with everything its entry needs. */
export interface NoEffectItem {
  compoundId: string;
  evidence: ResolvedEvidence;
  text: NoEffectText;
  /** NULL when any product of it has no stated price. */
  monthlyCost: number | null;
}

export interface DoseNotice {
  heading: string;
  body: string;
}

export interface CompoundContext {
  input: ScoredCompoundInput;
  sub: CompoundSubScore;
  /**
   * The price the USER gave, or null. `input.dollarsSpent` can instead be a share of their
   * monthly range (TECH_DOCS §2 Step 0): good enough to weight a score, but not a price to print
   * beside a product as though they had told us.
   */
  statedPrice: number | null;
  /** §4d: a product the others already cover. Null for the row that is judged on its dose. */
  extra: { productMg: number; totalMg: number; restMg: number } | null;
  /** Says that several products were added up, or that one could not be. Null for a single product. */
  combinedNote: string | null;
  tierRationale: string;
  lastReviewed: string; // ISO date
  reviewerName: string;
  sourceShortName: string;
  sources: SourceLink[];
  /** Signed % of effective dose vs studied range (negative = below). 0 when within/unknown. */
  percentDelta: number;
  /**
   * CLAIMS_COMPLIANCE §4b disclosure, or null when the outcome matched. Computed once in
   * assessment-service (the only place that knows the user's stated goal) and carried here so
   * every surface renders the identical sentence rather than each deriving its own.
   */
  outcomeMismatchNote: string | null;
  /**
   * §4d routing input. NULL means "not yet derived" and is never grounds for Stop — distinct
   * from the enum value `null_no_effect`, which means a study looked and found nothing.
   */
  directionOfEvidence: EvidenceDirection | null;
}

/**
 * The Start section as SERVED: the engine's shape plus the rendered §4e bundle disclosure.
 * Declared explicitly rather than relying on a spread — an object spread is not excess-property
 * checked, so `unreviewed_note` would have been present at runtime and absent from the type,
 * and the frontend could not have read it.
 */
export interface ReportStartBundle extends StartBundle {
  /** §4e sentence, or null when every content is reviewed. */
  unreviewed_note: string | null;
}
export interface ReportStartSection extends Omit<StartSection, 'tier3'> {
  tier3: ReportStartBundle[];
}

export interface OverlapGroup {
  sharedIngredient: string;
  productCount: number;
  /** NULL when any product in the group has no stated price. */
  approxMonthlyCost: number | null;
}

/**
 * The one input whose absence keeps the Preview from showing a score, or null when it shows one:
 *   review — no recognized compound has been reviewed. Nothing the user can add would change it.
 *   dose   — a reviewed compound is present, but none came with a usable dose.
 *   spend  — everything needed except what they spend.
 */
export type PreviewBlocker = 'review' | 'dose' | 'spend';

// ---- Preview (GET /assessment/:id/preview) ----------------------------------
// A compound the parser matched to the database, whether or not the user gave a dose.
// Recognition is separate from scorability: we recognize a compound as soon as it matches
// (so it shows in the Preview), but we can only SCORE it once a dose is also present.
export interface RecognizedCompound {
  compound_id: string;
  canonical_name: string;
  /**
   * NULL for a recognized-but-unreviewed compound (CLAIMS_COMPLIANCE §4e): it has no scoring
   * parameter, therefore no Evidence Tier, and §4e forbids giving it "a default or placeholder
   * grade of any kind". The null is why this is `TierLetter | null` rather than a letter with a
   * fallback — a fallback is exactly what §4e prohibits, and a nullable type makes every
   * consumer confront it. `tierSummary()` skips these; the UI renders "Not yet reviewed".
   */
  evidence_tier: TierLetter | null;
  /**
   * §4b: null unless this compound's Evidence Tier was established for an outcome other than
   * the user's stated priority. The tier badge is one of the two things §4b names, so the
   * disclosure has to travel with it.
   */
  outcome_mismatch_note: string | null;
  /** §4h: says "no effect" beside the tier, which on its own would read as praise. Usually null. */
  finding_note: string | null;
}

export interface PreviewResponse {
  sufficient_for_scoring: boolean;
  /**
   * Which input is missing, null when sufficient. The Preview used to work this out from its own
   * state and got it wrong: it told people who had chosen a spend range to add their spend, and
   * offered "add spend to unlock your score" on stacks no amount of spend could unlock.
   */
  blocked_by: PreviewBlocker | null;
  recognized_compounds: RecognizedCompound[];
  evidence_tier_summary: Record<TierLetter, number>;
  overlap_flags: Array<{ shared_ingredient: string; product_count: number; approx_monthly_cost: number | null }>;
  /** Different compounds on one pathway (§9). Information only: never in the score or waste. */
  pathway_overlaps: PathwayOverlap[];
  /** §4i: published warnings and totals above every study. Shown first; null when there are none. */
  safety_notes: SafetyNotes | null;
  /** §4g: a mineral left out because we do not know what its dose counts. */
  dose_notice: DoseNotice | null;
  spend_efficiency_index: number | null;
  /**
   * CLAIMS_COMPLIANCE §4f: why the score is what it is, keyed on the constraint that actually
   * bound it. NULL when there is no score to explain. Emitted as a finished sentence, never as
   * the raw dosingAccuracy/evidenceCeiling numbers — §4f puts this under the claim guard with
   * every other user-facing sentence, and a component choosing between sentences is how the
   * withdrawn score-band version escaped review.
   */
  interpretation_note: string | null;
  /**
   * CLAIMS_COMPLIANCE §4e: how many of the user's compounds the Spend Efficiency Index covers.
   * NULL when it covers all of them — §4e requires the statement only where a compound is
   * EXCLUDED, and stating "covers 2 of the 2" would raise a doubt that does not exist.
   */
  coverage_note: string | null;
  /** Disclosure that a monthly range stood in for missing prices, or null when none was needed. */
  spend_share_note: string | null;
  estimated_annual_waste: { low: number; high: number } | null;
  headline_finding: string;
  dose_comparisons: Array<{
    compound: string;
    evidence_tier: TierLetter;
    user_dose: { amount: number; unit: string };
    studied_range: { low: number; high: number; unit: string };
    /** §4d: the dose is outside our range, but a reviewed study used it. Null otherwise. */
    studied_doses_note: string | null;
    /** §4d: several products were added up. Null for a single product. */
    combined_note: string | null;
    percent_delta: number;
    source_short_name: string;
    /** §4b: the dose range is the other of the two things the disclosure covers. */
    outcome_mismatch_note: string | null;
    /** §9: a condition of the trials the reader needs, or null for most compounds. */
    study_context_note: string | null;
  }>;
}

// §4e: an unreviewed compound "must not be assigned a tier". It therefore counts toward NO
// bucket here — not a fifth one, and certainly not D, which is a reviewed verdict meaning the
// evidence is preliminary. The two are different claims: D says we looked, null says we have
// not. Summing them would tell a user their creatine was judged and found weak.
function tierSummary(recognized: RecognizedCompound[]): Record<TierLetter, number> {
  const summary: Record<TierLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const r of recognized) {
    if (r.evidence_tier == null) continue;
    summary[r.evidence_tier] += 1;
  }
  return summary;
}

function isTierAB(t: TierLetter): boolean {
  return t === 'A' || t === 'B';
}

/**
 * CLAIMS_COMPLIANCE §4f — which constraint actually bound the score.
 *
 * Derived HERE, from the sub-scores, and never inferred from the composite: min() is lossy, so
 * a composite of 60 cannot tell a well-dosed Tier C item from a badly-dosed Tier A one. The two
 * facts are independent and both are read straight off `CompoundSubScore`, which has carried
 * `dosingAccuracy` and `evidenceCeiling` since the engine was written — they were computed and
 * then discarded at this boundary, which is why the old sentence had nothing true to key on.
 *
 * Only SCORED items count. An unreviewed compound has no dosing accuracy and no ceiling (§4e),
 * and is excluded from the score it would otherwise be describing.
 */
function scoreConstraints(contexts: CompoundContext[]): ScoreConstraints {
  const ranges = contexts.map((c) => (c.extra ? false : c.sub.withinStudiedRange));
  return {
    doses: ranges.includes(false) ? 'some_outside' : ranges.includes(null) ? 'unknown' : 'all_inside',
    evidenceCaps: contexts.some((c) => c.sub.evidenceCeiling < MAX_EVIDENCE_CEILING),
  };
}

export function buildPreview(
  // Every matched compound (dose or not) — drives recognized_compounds + tier summary.
  recognized: RecognizedCompound[],
  // Only the scorable (dosed) compounds — drives dose comparisons + SEI/waste.
  contexts: CompoundContext[],
  result: StackScoreResult,
  overlaps: OverlapGroup[],
  opts: {
    blockedBy: PreviewBlocker | null;
    coverage: { scored: number; total: number };
    usesShare: boolean;
    pathwayOverlaps: PathwayOverlap[];
    doseNotice: DoseNotice | null;
    safetyNotes: SafetyNotes | null;
  },
): PreviewResponse {
  const sufficient = opts.blockedBy == null;

  const doseComparisons = sufficient
    ? contexts
        .filter(
          (c) =>
            isTierAB(tierLetter(c.input.evidenceTier)) &&
            c.input.rangeLowMg != null &&
            c.input.rangeHighMg != null,
        )
        .slice(0, 2)
        .map((c) => ({
          compound: c.input.canonicalName,
          evidence_tier: tierLetter(c.input.evidenceTier),
          user_dose: { amount: c.input.labelDoseMg, unit: 'mg' },
          studied_range: { low: c.input.rangeLowMg as number, high: c.input.rangeHighMg as number, unit: 'mg' },
          percent_delta: c.percentDelta,
          source_short_name: c.sourceShortName,
          studied_doses_note: dosesNote(c),
          combined_note: c.combinedNote,
          outcome_mismatch_note: c.outcomeMismatchNote,
          study_context_note: studyContextNote(c.input.compoundId),
        }))
    : [];

  // Headline must be a §9 template. Prefer a redundancy finding when one exists and its cost
  // is known; otherwise a neutral recognized-count statement (never a fabricated number).
  // §4e: recognizedSummary() ends "and matched each to an evidence tier", which is false as
  // soon as one recognized compound has none. Count the tiers actually present rather than
  // assuming every recognized compound has one.
  // Three mutually exclusive states, each with its own sentence:
  //   all reviewed  -> "...and matched each to an evidence tier"
  //   some reviewed -> "...we have matched an evidence tier to N of them; the rest have not..."
  //   none reviewed -> "...but none has been reviewed yet — so nothing here is scored"
  // The middle sentence cannot cover the third: "the rest have not been reviewed" implies some
  // were, and it previously rendered "0 are matched to an evidence tier" for a stack where
  // nothing was. Its own copy says "compounds" unconditionally, which is safe because that
  // state needs at least one of each and so is never singular.
  const reviewedCount = recognized.filter((r) => r.evidence_tier != null).length;
  const costedOverlap = overlaps.find(
    (o): o is OverlapGroup & { approxMonthlyCost: number } => o.approxMonthlyCost != null,
  );
  const recognizedHeadline = (): string => {
    if (recognized.length === 0) return recognizedSummary(0);
    if (reviewedCount === recognized.length) return recognizedSummary(recognized.length);
    if (reviewedCount === 0) return recognizedSummaryNoneReviewed(recognized.length);
    return recognizedSummaryWithUnreviewed({ total: recognized.length, reviewed: reviewedCount });
  };
  const headline =
    costedOverlap != null
      ? redundancyFlag({
          productCount: costedOverlap.productCount,
          sharedIngredient: costedOverlap.sharedIngredient,
          monthlyCost: costedOverlap.approxMonthlyCost,
        })
      : recognizedHeadline();

  return {
    sufficient_for_scoring: sufficient,
    blocked_by: opts.blockedBy,
    recognized_compounds: recognized,
    evidence_tier_summary: tierSummary(recognized),
    overlap_flags: overlaps.map((o) => ({
      shared_ingredient: o.sharedIngredient,
      product_count: o.productCount,
      approx_monthly_cost: o.approxMonthlyCost,
    })),
    pathway_overlaps: opts.pathwayOverlaps,
    safety_notes: opts.safetyNotes,
    dose_notice: opts.doseNotice,
    spend_efficiency_index: sufficient ? result.compositeScore : null,
    interpretation_note: sufficient ? scoreInterpretation(scoreConstraints(contexts)) : null,
    // §4e. Null whenever the score already covers everything, so the sentence never appears on
    // a fully scored stack. Also null when there is no score at all — a coverage claim about a
    // number that was not rendered would be meaningless.
    coverage_note: sufficient ? coverageSentenceFor(opts.coverage) : null,
    spend_share_note: sufficient && opts.usesShare ? spendShareNote() : null,
    estimated_annual_waste: sufficient
      ? { low: result.waste.annualLow, high: result.waste.annualHigh }
      : null,
    headline_finding: headline,
    dose_comparisons: doseComparisons,
  };
}

// ---- Report (GET /assessment/:id/report) ------------------------------------
interface EvidenceMeta {
  evidence_tier: TierLetter;
  tier_rationale: string;
  last_reviewed: string;
  reviewer_name: string;
  /** For the §4 claim guard and for tracing. Not shown to users: `sources` is. */
  source_ids: string[];
  sources: SourceLink[];
  /** §4b disclosure for this row, or null when the outcome matched. */
  outcome_mismatch_note: string | null;
  /** §9: a condition of the trials the reader needs, or null for most compounds. */
  study_context_note: string | null;
}

/** One §4h entry. `context` is as much a part of it as the finding. */
export interface NoEffectEntry extends Omit<EvidenceMeta, 'outcome_mismatch_note' | 'study_context_note'> {
  compound_id: string;
  compound: string;
  finding: string;
  context: string;
  reference: SourceLink;
  monthly_cost: number | null;
}

/** Educational "further reading" link on a Stop/Keep row. Never a roundup (CLAIMS §6). */
type LearnMore = { learn_more?: Article };

export interface ReportResponse {
  /**
   * NULL when nothing in the stack was scored. Never 0 in that case: 0/100 is a verdict, and no
   * verdict was reached (§4e, "absence of review is not a finding").
   */
  composite_score: number | null;
  /** Why there is no score. Null whenever there is one. */
  not_scored_note: string | null;
  /** True only for an "avoid" interaction BETWEEN two compounds in the stack. */
  safety_flag: boolean | null;
  /** §11.4, for a "yes" to the pregnancy, medication or condition question. Independent of safety_flag. */
  clinician_note: { heading: string; body: string } | null;
  /** §4i: published warnings and totals above every study. Shown first; null when there are none. */
  safety_notes: SafetyNotes | null;
  /** Different compounds on one pathway (§9). Information only: never in the score or waste. */
  pathway_overlaps: PathwayOverlap[];
  /** §4g: a mineral left out because we do not know what its dose counts. */
  dose_notice: DoseNotice | null;
  /** `est_monthly_waste` is null when the user gave no price for that item. */
  stop: Array<EvidenceMeta & LearnMore & { compound: string; reason: string; est_monthly_waste: number | null }>;
  /**
   * §4d: the compound is supported, the amount is not the amount that was studied. Rendered
   * BETWEEN Stop and Keep.
   *
   * Carries `monthly_cost`, not `est_monthly_waste`. The section says the compound is worth
   * keeping, so labelling its spend "waste" on the row would contradict the section it sits
   * in. Nothing is hidden by this: an out-of-range dose still contributes its shortfall to
   * Estimated Annual Waste, which the report shows at the top.
   *
   * Null when the user gave no price for that item — not 0, which reads as "this is free".
   */
  adjust: Array<EvidenceMeta & LearnMore & { compound: string; reason: string; monthly_cost: number | null }>;
  keep: Array<EvidenceMeta & LearnMore & { compound: string; note: string; monthly_cost: number | null }>;
  /** Legacy per-compound "start" suggestions (unused; superseded by start_section). */
  start: Array<EvidenceMeta & { compound: string; reason: string; affiliate_link?: null }>;
  /**
   * Affiliate "Start" section — Tier 1/2/3 products (firewalled affiliate-engine output), with
   * each bundle's §4e disclosure sentence rendered onto it here.
   */
  start_section: ReportStartSection;
  /** Article cross-links (firewalled article-engine output). Roundups are Start-only. */
  article_links: ArticleLinks;
  /**
   * §4h — nutrients whose trials found no effect of taking extra. Not an action section: it asks for
   * nothing, and none of these is in the score or the waste figure.
   */
  no_effect: { heading: string; description: string; items: NoEffectEntry[] };
  /**
   * CLAIMS_COMPLIANCE §4e — compounds the registry recognises and the evidence review has not
   * reached. A PLAIN LIST, deliberately not a fourth action section: Stop, Adjust and Keep each
   * assert something about the evidence, and §4e is explicit that "absence of review is not a
   * finding, and must never be rendered as one". Carries a name and nothing else — no tier, no
   * range, no direction, no cost — because there is nothing else to carry.
   *
   * `heading` and `description` travel with the data so the wording is founder-approved copy
   * held in one place (claim-templates) rather than retyped in a component.
   */
  not_yet_reviewed: {
    heading: string;
    description: string;
    compounds: Array<{ compound_id: string; compound: string }>;
  };
  /**
   * NULL when nothing was scored, or when we do not know what the scored compounds cost. "$0–$0"
   * would claim there is no waste; the truth is that it could not be estimated.
   */
  total_estimated_annual_waste: { low: number; high: number } | null;
  /** Disclosure that a monthly range stood in for missing prices, or null when none was needed. */
  spend_share_note: string | null;
  /** §4f interpretation of the composite, keyed on the binding constraint. */
  interpretation_note: string | null;
  /** §4e coverage statement, or null when the score covers every compound entered. */
  coverage_note: string | null;
}

function meta(c: CompoundContext): EvidenceMeta {
  const m: EvidenceMeta = {
    evidence_tier: tierLetter(c.input.evidenceTier),
    tier_rationale: c.tierRationale,
    last_reviewed: c.lastReviewed,
    reviewer_name: c.reviewerName,
    source_ids: c.input.contributingSourceIds,
    sources: c.sources,
    outcome_mismatch_note: c.outcomeMismatchNote,
    study_context_note: studyContextNote(c.input.compoundId),
  };
  // CLAIMS §4 hard gate: refuse to emit a claim object missing tier or sources.
  assertClaimCompliant({ evidenceTier: c.input.evidenceTier, sourceIds: c.input.contributingSourceIds }, c.input.canonicalName);
  return m;
}

function noEffectEntry(n: NoEffectItem): NoEffectEntry {
  const ev = n.evidence;
  assertClaimCompliant({ evidenceTier: ev.evidenceTier, sourceIds: ev.contributingSourceIds }, ev.canonicalName);
  return {
    compound_id: n.compoundId,
    compound: ev.canonicalName,
    finding: n.text.finding,
    context: n.text.context,
    reference: n.text.reference,
    monthly_cost: n.monthlyCost == null ? null : round2(n.monthlyCost),
    evidence_tier: tierLetter(ev.evidenceTier),
    tier_rationale: ev.tierRationale,
    last_reviewed: ev.lastReviewed,
    reviewer_name: ev.reviewerName,
    source_ids: ev.contributingSourceIds,
    sources: ev.sources ?? [],
  };
}

/**
 * The sentence rendered on a row, given the section §4d placed it in.
 *
 * THE SECTION IS AN INPUT, deliberately. §4d: "Any item placed in Adjust must state the
 * finding that put it there, regardless of its Evidence Tier: a section that names an action
 * must show its reason." Gating the dose comparison on Tier A/B — the previous behaviour —
 * would put a Tier C item under a heading that names an action while saying nothing about what
 * to adjust. The tier says how much confidence to place in the finding, not whether a range exists.
 *
 * The same sentence is used in every section, so a row in Stop says the truth about its dose too. It
 * used to say "Studies of NMN have used doses around 5000 mg", quoting the user's own number back as if
 * a study had used it (2027-01-02).
 *
 * No branch here instructs a dose. Every sentence states the user's dose, the range we compare with,
 * and the distance between them, which is the §4d boundary between evidence and prescription.
 */
function reasonFor(c: CompoundContext): string {
  const { canonicalName: compound, labelDoseMg: amount, rangeLowMg: rangeLow, rangeHighMg: rangeHigh } = c.input;
  if (rangeLow == null || rangeHigh == null) return noStudiedRangeNote(compound);
  if (c.extra) return extraProductNote(c.extra);
  const comparison = c.sub.withinStudiedRange
    ? withinRangeNote({ compound, amount, unit: 'mg', rangeLow, rangeHigh })
    : doseComparison({ compound, amount, unit: 'mg', percent: c.percentDelta, rangeLow, rangeHigh });
  return [comparison, dosesNote(c), c.combinedNote].filter(Boolean).join(' ');
}

/** Null unless the dose is outside our range and inside what reviewed studies gave people. */
function dosesNote(c: CompoundContext): string | null {
  const { studiedLowMg: lowMg, studiedHighMg: highMg } = c.input;
  if (c.extra || c.sub.withinStudiedRange !== false || !c.sub.usedInStudies || lowMg == null || highMg == null) return null;
  return studiedDosesNote({ lowMg, highMg });
}

/** Which section §4d puts this row in. Also read when choosing which compounds may carry a product link. */
export const sectionOf = (c: CompoundContext): FindingSection =>
  routeFinding({
    evidenceTier: c.input.evidenceTier,
    isRedundant: c.extra != null,
    directionOfEvidence: c.directionOfEvidence,
    withinStudiedRange: c.sub.withinStudiedRange,
  });

export function buildReport(
  contexts: CompoundContext[],
  result: StackScoreResult,
  startSection: StartSection,
  articleLinks: ArticleLinks,
  opts: {
    notYetReviewed: ReadonlyArray<{ compoundId: string; canonicalName: string }>;
    coverage: { scored: number; total: number };
    recognizedCount: number;
    /** Recognized compounds that have an Evidence Tier, whether or not they could be scored. */
    reviewedCount: number;
    /** Whether we know what the scored compounds cost. */
    spendKnown: boolean;
    usesShare: boolean;
    safetyAnswer: SafetyAnswer | null;
    pathwayOverlaps: PathwayOverlap[];
    doseNotice: DoseNotice | null;
    safetyNotes: SafetyNotes | null;
    noEffect: NoEffectItem[];
  },
): ReportResponse {
  const anythingScored = contexts.length > 0;
  const stop: ReportResponse['stop'] = [];
  const adjust: ReportResponse['adjust'] = [];
  const keep: ReportResponse['keep'] = [];

  // Educational link for this compound's row, if the founder's mapping has one. Educational
  // articles are the ONLY kind allowed here (CLAIMS §6): a roundup in a Stop/Keep row would
  // blur the independence claim the same way a paid ranking would.
  const learnMoreFor = (compoundId: string): LearnMore => {
    const a = articleLinks.learn_more[compoundId];
    return a ? { learn_more: a } : {};
  };

  for (const c of contexts) {
    // ONE decision, made in one place (CLAIMS_COMPLIANCE §4d). This loop no longer decides
    // anything about placement — it only builds the row for whichever section §4d names.
    const section = sectionOf(c);

    if (section === 'stop') {
      // A redundant copy wastes its whole cost; anything else Stopped wastes the portion its
      // dosing shortfall accounts for. Unchanged from the previous implementation.
      const wastedFraction = c.extra ? 1 : c.sub.usedInStudies ? 0 : (100 - c.sub.dosingAccuracy) / 100;
      stop.push({
        compound: c.input.canonicalName,
        reason: reasonFor(c),
        est_monthly_waste: c.statedPrice == null ? null : round2(c.statedPrice * wastedFraction),
        ...meta(c),
        ...learnMoreFor(c.input.compoundId),
      });
    } else if (section === 'adjust') {
      adjust.push({
        compound: c.input.canonicalName,
        reason: reasonFor(c),
        monthly_cost: c.statedPrice == null ? null : round2(c.statedPrice),
        ...meta(c),
        ...learnMoreFor(c.input.compoundId),
      });
    } else {
      keep.push({
        compound: c.input.canonicalName,
        note: reasonFor(c),
        monthly_cost: c.statedPrice == null ? null : round2(c.statedPrice),
        ...meta(c),
        ...learnMoreFor(c.input.compoundId),
      });
    }
  }

  return {
    composite_score: anythingScored ? result.compositeScore : null,
    not_scored_note: anythingScored
      ? null
      : opts.noEffect.length > 0 && opts.noEffect.length === opts.reviewedCount
        ? NO_EFFECT_NOT_SCORED
        : nothingScoredNote({ recognized: opts.recognizedCount, reviewed: opts.reviewedCount }),
    safety_flag: result.safetyFlag,
    pathway_overlaps: opts.pathwayOverlaps,
    safety_notes: opts.safetyNotes,
    dose_notice: opts.doseNotice,
    // Only for "yes". "Prefer not to say" and "no" are covered by the disclaimer at the top of
    // every report, which already sends anyone with a medication or condition to a physician.
    clinician_note: opts.safetyAnswer === 'yes' ? clinicianNote() : null,
    stop,
    adjust,
    keep,
    start: [], // legacy field retained for the §6 contract; superseded by start_section.
    // From the firewalled affiliate-engine (see assessment-service). Its bundles carry the
    // unreviewed CONTENT NAMES as data; the §4e sentence is rendered here, where all claim copy
    // is rendered, rather than in the engine — which states that it emits no user-facing text.
    start_section: {
      ...startSection,
      tier3: startSection.tier3.map((b) => ({
        ...b,
        unreviewed_note: bundleUnreviewedNote(b.unreviewed_names),
      })),
    },
    article_links: articleLinks, // from the firewalled article-engine (see assessment-service).
    // §4e. No claim-guard call here, and that is correct rather than an omission: the guard
    // (CLAIMS §4) requires an evidence tier and source ids on every claim object, and these
    // rows make no claim about a compound — they state only that we have not reviewed it.
    no_effect: {
      heading: NO_EFFECT_HEADING,
      description: NO_EFFECT_DESCRIPTION,
      items: opts.noEffect.map(noEffectEntry),
    },
    not_yet_reviewed: {
      heading: NOT_YET_REVIEWED_HEADING,
      description: NOT_YET_REVIEWED_DESCRIPTION,
      compounds: opts.notYetReviewed.map((u) => ({ compound_id: u.compoundId, compound: u.canonicalName })),
    },
    total_estimated_annual_waste:
      anythingScored && opts.spendKnown
        ? { low: result.waste.annualLow, high: result.waste.annualHigh }
        : null,
    spend_share_note: anythingScored && opts.usesShare ? spendShareNote() : null,
    interpretation_note: anythingScored ? scoreInterpretation(scoreConstraints(contexts)) : null,
    // §4e: a statement of what the score covers has nothing to describe without a score.
    coverage_note: anythingScored ? coverageSentenceFor(opts.coverage) : null,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
