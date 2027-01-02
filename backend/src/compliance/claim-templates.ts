// Parameterized claim templates — the ONLY source of user-facing finding/headline text
// (CLAIMS_COMPLIANCE §9, TECH_DOCS §4). No freehand claim sentences ship: every string the
// API renders about a compound comes from one of these functions. Tier-appropriate hedging
// is baked in (CLAIMS §4): Tier C/D never state a dose-adequacy verdict.
import type { EvidenceTier } from '../db/schema.js';
import { goalLabel } from '../db/goals.js';

/** Public single-letter tier used in API responses and copy. */
export type TierLetter = 'A' | 'B' | 'C' | 'D';

export function tierLetter(tier: EvidenceTier): TierLetter {
  return tier.charAt(0) as TierLetter;
}

/**
 * Where a dose sits against the range we compare with (§9).
 *
 * Never "the range used in human research": it is our own selection, narrower than what has been studied,
 * and the old wording was false for six of the seven scored compounds (2027-01-02). Not "the range we
 * use" either, which can be read as an instruction to take it.
 * It also named one paper as the basis of the whole range; the row lists every paper instead.
 */
export function doseComparison(params: {
  compound: string;
  amount: number;
  unit: string;
  percent: number; // signed; negative = below the range
  rangeLow: number;
  rangeHigh: number;
}): string {
  const dir = params.percent < 0 ? 'below' : 'above';
  return (
    `Your current intake of ${params.compound} is ${params.amount} ${params.unit} — ` +
    `${Math.abs(params.percent)}% ${dir} the range we compare with ` +
    `(${params.rangeLow}–${params.rangeHigh} ${params.unit}).`
  );
}

/** Within-range statement — a factual comparison, no benefit claim (CLAIMS §0). */
export function withinRangeNote(params: {
  compound: string;
  amount: number;
  unit: string;
  rangeLow: number;
  rangeHigh: number;
}): string {
  return (
    `Your current intake of ${params.compound} is ${params.amount} ${params.unit}, within the ` +
    `range we compare with (${params.rangeLow}–${params.rangeHigh} ${params.unit}).`
  );
}

/**
 * For a dose outside our range that a reviewed study did give people (§4d). The figures come from
 * dose_records (db/studied-doses.ts), never from our range.
 */
export function studiedDosesNote(params: { lowMg: number; highMg: number }): string {
  const doses = params.lowMg === params.highMg ? `a dose of ${params.lowMg} mg` : `doses from ${params.lowMg} to ${params.highMg} mg`;
  return `Studies we reviewed have tested ${doses}, so we don't count this as waste.`;
}

/**
 * Several products of one compound, judged as one dose (§4d). Null for a single product with a dose.
 */
export function combinedProductsNote(params: { counted: number; unread: number }): string | null {
  const all = params.counted + params.unread;
  if (all < 2) return null;
  if (params.unread === 0) return `This adds up your ${all} products.`;
  return `This counts ${params.counted} of your ${all} products. We couldn't read a daily dose for the rest.`;
}

/**
 * A product under Stop because the others already cover it (§4d). True whichever is higher, our range or
 * the studied doses: the total is above both.
 */
export function extraProductNote(params: { productMg: number; totalMg: number; restMg: number }): string {
  return (
    `Your products of this compound add up to ${params.totalMg} mg a day, which is above the range we compare with and above every amount tested in the studies we reviewed. ` +
    `Without this ${params.productMg} mg product, the rest still add up to ${params.restMg} mg.`
  );
}

/**
 * Outcome-mismatch disclosure (CLAIMS_COMPLIANCE §4b). Rendered on every surface that shows a
 * finding scored against an outcome other than the one the user chose.
 *
 * Both outcomes render as DISPLAY LABELS via goalLabel(), never as raw goal_tags — §4b
 * requires the sentence to name the outcomes as the user would recognize them, and
 * "training_and_recovery" is not that.
 *
 * Returns null when the outcomes match, so the caller cannot accidentally render an empty or
 * self-referential disclosure: "no evidence for X on healthy aging ... measured against healthy
 * aging instead" would be false. `claim-templates.test.ts` pins that it stays absent.
 */
export function outcomeMismatchNote(params: {
  compound: string;
  chosenGoalTag: string | null;
  selectedGoalTag: string;
}): string | null {
  if (params.chosenGoalTag == null || params.chosenGoalTag === params.selectedGoalTag) return null;
  return `Our reviewed database has no evidence for ${params.compound} on ${goalLabel(params.chosenGoalTag)}. Its Evidence Tier and dose range below are measured against ${goalLabel(params.selectedGoalTag)} instead.`;
}

/**
 * No studied dose range exists for this compound (CLAIMS_COMPLIANCE §4d). Rendered on an
 * Adjust row, where §4d requires the item to "state the finding that put it there".
 *
 * It states what is missing on OUR side, not a shortcoming of the user's dose: there is
 * nothing to compare against, which is different from a dose being wrong. No range means no
 * distance to report, so this sentence carries no number and no verdict.
 */
export function noStudiedRangeNote(compound: string): string {
  return `Our reviewed database has no studied dose range for ${compound}, so your dose could not be compared against research.`;
}

/** Redundancy flag (CLAIMS §9). */
export function redundancyFlag(params: {
  productCount: number;
  sharedIngredient: string;
  monthlyCost: number;
}): string {
  return (
    `You're taking ${params.productCount} products that each contain ${params.sharedIngredient}. ` +
    `Combined, you're spending approximately $${round(params.monthlyCost)}/month on overlapping sources.`
  );
}

/**
 * NMN and NR taken together (§9, founder-approved 2027-01-01). Do not reword.
 *
 * NOT redundancyFlag: that says two products "each contain" the same ingredient, which is false of
 * these two. It states the shared pathway, the cost, and the limit of what we know. The last
 * sentence is true only while no reviewed study tests the two together; a test watches for one.
 */
export function nmnNrOverlapNote(params: { source: string; monthlyCost: number | null }): {
  heading: string;
  body: string;
} {
  const cost = params.monthlyCost ? ` Together they cost you about $${round(params.monthlyCost)} a month.` : '';
  // Source names arrive cut at their first full stop ("Covarrubias AJ, et al"). That suits a name at
  // the end of a sentence; inside brackets the abbreviation needs its stop back.
  const source = params.source.replace(/\bet al$/, 'et al.');
  return {
    heading: 'NMN and NR overlap',
    body:
      `Your body uses both NMN and NR to make NAD+, through the same pathway (${source}).${cost} ` +
      `Our reviewed research includes no study of the two taken together, so we can't say whether taking both does more than taking one.`,
  };
}

/**
 * The condition the creatine trials were run under (§9). Shown on every creatine result.
 *
 * Founder-approved copy (2027-01-01), inserted verbatim. Do not reword. "Most of" matters: 23 of the
 * 69 trials in Kazeminasab 2025 had no exercise, so "These trials" on its own would be false.
 *
 * The second sentence is Delpino 2022, which is why that paper is a listed source of both results.
 * It says lean mass and nothing wider: in Kazeminasab 2025, squat and peak power rose without training.
 */
export function creatineTrainingNote(): string {
  return `Most of these trials paired creatine with resistance training. Without exercise, one pooled analysis found no gain in lean mass.`;
}

/**
 * Who the magnesium results did not hold for, and who should be careful (§9). Shown on every magnesium
 * result. Founder-approved copy (2027-01-01), inserted verbatim. Do not reword.
 *
 * Without the first sentence, "Keep" would tell a healthy reader more than the trials found. It names
 * no condition it worked in, because that would be a disease claim (§5). Sources: Argeros 2025 for the
 * first sentence, Mohammadi 2026 (section 4.4) for the second.
 */
export function magnesiumContextNote(): string {
  return (
    `One pooled analysis found no significant effect on blood pressure in people whose blood pressure was already normal, or in people with normal magnesium levels. ` +
    `If you have kidney disease, ask a physician before taking magnesium, because it can build up in the body.`
  );
}

/**
 * "No added benefit found" (§4h). Founder-approved copy (2027-01-01), inserted verbatim. Do not
 * reword, here or in the vitamin D3 texts below. Nobody can see any of it before
 * db/vitamin-d3-evidence.ts is signed off.
 */
export const NO_EFFECT_HEADING = 'No added benefit found';
export const NO_EFFECT_DESCRIPTION =
  'Studies of these found no effect on the outcomes named. They are left out of your score and waste estimate, because whether you need them depends on things this report cannot see.';

/** Nothing to score, and the reviewed part of the stack is all "no effect". */
export const NO_EFFECT_NOT_SCORED =
  'Nothing here is scored, because studies found no effect for what we have reviewed in your stack. The details are below.';

/** Beside the tier on the Preview, where "Tier A" alone would read as praise. */
export const NO_EFFECT_PREVIEW = 'Studies found no effect. Your full report says what they tested.';

/**
 * Vitamin D3. "No significant effect", not "no effect", on deaths: the authors of Zhang 2019 call it
 * "not a positive study, but ... also not an unambiguously negative study". "Nearly 9 in 10": in VITAL
 * (Manson 2019), 87.3% of the 15,787 people with a blood test had 20 ng/mL or more, the level it calls
 * recommended for bone health, and everyone agreed to limit their own supplements to 800 IU a day.
 */
export function vitaminDNoEffect() {
  return {
    finding: 'Pooled trials found no significant effect of vitamin D on bone fractures or on deaths from any cause.',
    context:
      'These trials tested taking extra. In the largest one we reviewed, nearly 9 in 10 people tested already had an adequate vitamin D level, and everyone could take up to 800 IU of their own. ' +
      'So this does not mean you can skip the amount official guidelines recommend, and it says little about a deficiency. One 2024 guideline also suggests vitamin D for some groups, including people aged 75 and over and during pregnancy. ' +
      'If a physician told you to take it, don\'t stop without asking them.',
    reference: { label: 'Endocrine Society guideline, 2024', url: 'https://doi.org/10.1210/clinem/dgae290' },
  };
}

/** Above the US upper limit for vitamin D, which counts food as well (§4h). Founder-approved copy (2027-01-01). Do not reword. */
export function vitaminDLimitNote(params: { totalIu: number; limitIu: number; atLeast: boolean }): string {
  return (
    `Your supplements add up to ${params.atLeast ? 'at least ' : ''}${params.totalIu} IU of vitamin D. ` +
    `That is above ${params.limitIu} IU, the US daily upper limit for vitamin D from food and supplements together. ` +
    `Too much can cause nausea, muscle weakness, confusion and kidney stones. A physician may set a higher dose for a time to treat a deficiency.`
  );
}

/**
 * A mineral dose we could not use, because we do not know whether it counts the mineral itself (§4g).
 * Founder-approved copy (2027-01-01), inserted verbatim. Do not reword.
 */
export function elementalDoseUnknownNote(params: { mineral: string; partly: boolean }): { heading: string; body: string } {
  const name = params.mineral[0].toUpperCase() + params.mineral.slice(1);
  return {
    heading: `We left ${params.partly ? `some of your ${params.mineral}` : params.mineral} out of your score`,
    body:
      `Studies count only the ${params.mineral} in a supplement, and we don't know whether your dose does. ` +
      `Look for the "${name}" line in the Supplement Facts box on the label, then run the audit again with that amount.`,
  };
}

/**
 * Above the US upper limit for a mineral from supplements (§4g).
 * Founder-approved copy (2027-01-01), inserted verbatim. Do not reword.
 *
 * It states a published limit and what it is for. It gives no instruction about what to take (§4d),
 * and it moves no score: a dose can sit inside the studied range and above this limit at once.
 */
export function supplementLimitNote(params: { mineral: string; totalMg: number; limitMg: number; atLeast: boolean }): string {
  return (
    `Your supplements add up to ${params.atLeast ? 'at least ' : ''}${round(params.totalMg)} mg of ${params.mineral}. ` +
    `That is above ${params.limitMg} mg, the US daily upper limit for ${params.mineral} from supplements and medicines. ` +
    `Going over it can cause diarrhea, nausea and cramping. The limit does not apply to ${params.mineral} a physician told you to take.`
  );
}

/**
 * CLAIMS_COMPLIANCE §4e. Rendered instead of recognizedSummary() when the stack holds a
 * compound the evidence review has not reached, because that sentence ends "and matched each
 * to an evidence tier" — which stops being true the moment one of them has no tier. The old
 * sentence also under-counted: unreviewed compounds were dropped before it ran, so a two
 * compound stack reported "We recognized 1 compound".
 *
 * Founder-approved copy, inserted verbatim. Do not reword.
 */
export function recognizedSummaryWithUnreviewed(params: { total: number; reviewed: number }): string {
  return `We recognized ${params.total} compounds in your stack. We have matched an evidence tier to ${params.reviewed} of them; the rest have not been reviewed yet.`;
}

/**
 * §4e state 3: nothing in the stack has been reviewed. Needs its own sentence because the
 * mixed-state one above says "the rest have not been reviewed yet", which implies some were —
 * and before this existed, a wholly unreviewed stack rendered "0 are matched to an evidence
 * tier; the rest have not been reviewed yet". Founder-approved copy, verbatim.
 */
export function recognizedSummaryNoneReviewed(n: number): string {
  return `We recognized ${n} ${pluralCompounds(n)} in your stack, but none has been reviewed yet — so nothing here is scored.`;
}

/**
 * CLAIMS_COMPLIANCE §4f — the sentence beside the Spend Efficiency Index.
 *
 * KEYED ON THE BINDING CONSTRAINT, NOT ON THE SCORE. Until 2026-08-06 three sentences were
 * selected by score band inside the React component, and the middle band said "A meaningful
 * share of your spend sits outside the studied ranges." On the live 2026-08-06 stack that was
 * simply false: the one scored compound was NMN at 250 mg against a 250-500 mg range —
 * dosing accuracy 100, inside the range, $0 of waste — and the score was 60 only because a
 * Tier C ceiling capped it. The score-ceilings footnote directly beneath said so, so the
 * screen contradicted itself and the sentence was the wrong half.
 *
 * §4f: "A composite score does not identify its own cause." min(dosingAccuracy,
 * evidenceCeiling) is lossy — 60 can be a well-dosed Tier C item or a badly-dosed Tier A one,
 * and those call for opposite responses. So the two constraints are tested independently.
 *
 * "Every dose WE SCORED" and "every compound WE SCORED" (founder-approved 2027-01-01): a stack can
 * hold compounds we have not reviewed or could not recognize. Their doses were never compared and
 * they have no tier, so neither half may speak for them.
 *
 * Founder-approved copy, inserted verbatim. Do not reword.
 */
export interface ScoreConstraints {
  /**
   * Where the scored doses sit against their studied ranges. Asked directly, NOT inferred from
   * whether dosing lowered the score: NMN at 200 mg (range 250-500, Tier C) has a dosing accuracy
   * of 80 under a ceiling of 60, so dosing did not bind — and until 2027-01-01 the report said
   * "Every dose you entered sits inside the range" above a row calling that dose 20% below it.
   *
   * `unknown`: none is outside, but at least one scored compound has no studied range.
   */
  doses: 'all_inside' | 'some_outside' | 'unknown';
  /** Any scored item whose evidenceCeiling is below the maximum — the tier is under A. */
  evidenceCaps: boolean;
}

/** Null when no approved sentence would be true (§4f): `unknown` is neither inside nor outside. */
export function scoreInterpretation(c: ScoreConstraints): string | null {
  if (c.doses === 'unknown') return null;
  if (c.doses === 'some_outside' && c.evidenceCaps) {
    return `Some of your doses sit outside the range we compare with, and the evidence behind some compounds limits how high this score can go.`;
  }
  if (c.doses === 'some_outside') {
    return `Some of your doses sit outside the range we compare with, which is what limits this score.`;
  }
  if (c.evidenceCaps) {
    return `Every dose we scored sits inside the range we compare with. What limits this score is the strength of the evidence behind these compounds, not your dosing.`;
  }
  return `Every dose we scored sits inside the range we compare with, and every compound we scored is at Evidence Tier A.`;
}

/**
 * §4e coverage statement, widened by §4f-era review: the waste estimate is computed over the
 * same scored items as the score, so the sentence now names both. It previously named only
 * the score while sitting directly beneath the waste figure it also qualified.
 *
 * Founder-approved copy, inserted verbatim. Do not reword.
 */
export function coverageSentence(params: { scored: number; total: number }): string {
  return `This score and the waste estimate cover ${params.scored} of the ${params.total} compounds you entered.`;
}

/**
 * §4e — why there is no Spend Efficiency Index, shown in the place the number would have been.
 *
 * Until 2026-12-31 the report rendered "0/100" whenever nothing was scored: a stack of creatine,
 * vitamin D3 and magnesium looked like a failing grade when no judgement had been made at all.
 *
 * Two different causes, because each asks something different of the reader:
 *   nothing reviewed  — ours. Reuses the founder-approved Preview sentence verbatim.
 *   no readable dose  — theirs to fix. Founder-approved copy (2026-12-31). Do not reword.
 */
export function nothingScoredNote(params: { recognized: number; reviewed: number }): string | null {
  if (params.recognized === 0) return null;
  if (params.reviewed === 0) return recognizedSummaryNoneReviewed(params.recognized);
  return `None of the compounds we have reviewed came with a dose we could read, so nothing here is scored.`;
}

/**
 * TECH_DOCS §2 Step 0 — disclosed wherever a monthly spend RANGE stood in for prices the user did
 * not give. The even split is our assumption, not something they told us, so it is stated beside
 * the figures it produced.
 *
 * Founder-approved copy (2026-12-31), inserted verbatim. Do not reword.
 */
export function spendShareNote(): string {
  return `Where an item has no price of its own, this score and waste estimate give it an even share of the monthly spend range you chose.`;
}

/** §4i. Above the notes at the top of the Preview, the report and the email. */
export const SAFETY_NOTES_HEADING = 'Safety notes for what you take';
export const SAFETY_NOTES_INTRO = 'These are not part of your score. Talk to a physician or pharmacist if any of them applies to you.';

/** §4i: more than our range and more than any study we hold. Says what we do not know, and no harm we cannot show. */
export function aboveAllStudiesNote(params: { compound: string; totalMg: number; atLeast: boolean }): string {
  return (
    `Your daily total is ${params.atLeast ? 'at least ' : ''}${round(params.totalMg)} mg of ${params.compound}. ` +
    `That is above the range we compare with and above every amount tested in the studies we reviewed, so we can't say it is safe. ` +
    `Talk to a physician before going on with this amount.`
  );
}

/** §4i: over a US upper limit for a nutrient we have not reviewed. Amounts arrive with their unit. */
export function nutrientLimitNote(params: { nutrient: string; total: string; limit: string; atLeast: boolean; compoundWeight?: string }): string {
  return (
    `Your supplements add up to ${params.atLeast ? 'at least ' : ''}${params.total} of ${params.nutrient}. ` +
    `That is above ${params.limit}, the US daily upper limit for ${params.nutrient} from food and supplements together. ` +
    (params.compoundWeight ? `If your label gives the weight of a whole compound, such as ${params.compoundWeight}, the ${params.nutrient} in it is less. ` : '') +
    `Talk to a physician before going on with this amount.`
  );
}

/** §4i: published cautions, each read on the page that safety-notes.ts links beside it. */
export const CAUTIONS = {
  berberine: 'People who are pregnant or breastfeeding should not use berberine, and it should not be given to infants. It might also interact with medicines.',
  ashwagandha:
    'Ashwagandha should be avoided during pregnancy and should not be used while breastfeeding. It might interact with some medicines, including those for diabetes, high blood pressure and the thyroid, and with sedatives. Liver injury has been reported, although rarely.',
  curcumin: 'Turmeric supplements may be unsafe during pregnancy. Liver damage has been reported in some people who used curcumin products made to absorb better.',
  greenTeaExtract: 'Liver injury has been reported in some people who used green tea extracts, although it is uncommon. Green tea may also interact with medicines.',
  coq10: 'CoQ10 may interact with warfarin, a blood thinner, and with insulin. It may also not be compatible with some types of cancer treatment.',
  melatonin:
    'People with epilepsy, and people who take blood thinners, need to be under medical supervision when taking melatonin. Its safety in pregnancy and breastfeeding has not been studied enough.',
  vitaminK2:
    'In one study, low doses of vitamin K2 weakened the effect of a blood thinner of the same type as warfarin. Its authors say people who take these medicines should avoid vitamin K2 supplements.',
} as const;

/**
 * §11.4 — shown when the user answered YES to the medication-or-condition question. That screen
 * promises the report "will highlight when a conversation with a qualified clinician may be
 * appropriate", and until 2026-12-31 nothing did: the answer was dropped at the API.
 *
 * It says plainly that the report does not fully check these, because the app never asks which one
 * applies. It repeats the question's own words and infers nothing further about the person.
 * Pregnancy and breastfeeding were added 2027-01-02.
 */
export function clinicianNote(): { heading: string; body: string } {
  return {
    heading: 'Talk to a physician before changing your stack',
    body:
      'You told us you are pregnant or breastfeeding, take a medication, or have a condition that could affect supplement safety. ' +
      'This report does not fully check your stack against any of these, so go over it with ' +
      'a physician before you start, stop, or change anything.',
  };
}

/**
 * §4e: a bundle that contains a compound we have not reviewed says so, beside the contents.
 * STATIC — a property of the bundle, not of the reader. It does not depend on what is in any
 * given stack, so it renders whenever the bundle renders.
 *
 * Founder-approved copy, inserted verbatim. Do not reword.
 */
export function bundleUnreviewedNote(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  const params = { names: names.join(', ') };
  return `Not evidence-reviewed: ${params.names}`;
}

/**
 * The sentence, or null when the score covers everything the user entered. Null is the whole
 * point: §4e requires the statement only where a compound is EXCLUDED, and rendering "covers 2
 * of the 2" on a fully scored stack would raise a doubt that does not exist.
 */
export function coverageSentenceFor(params: { scored: number; total: number }): string | null {
  if (params.total <= 0 || params.scored >= params.total) return null;
  return coverageSentence(params);
}

/** Section heading for the §4e list. Founder-approved, verbatim. */
export const NOT_YET_REVIEWED_HEADING = 'Not yet reviewed';

/** Section description for the §4e list. Founder-approved, verbatim. */
export const NOT_YET_REVIEWED_DESCRIPTION =
  'We recognize these compounds, but our evidence review hasn\'t reached them yet — so they aren\'t scored.';

/** Neutral recognized-count statement for a State-B preview (no fabricated numbers). */
/**
 * "1 compound" / "2 compounds". A bare count in subject position reads wrong at one, and the
 * original headline shipped that bug: a single-compound stack rendered "We recognized 1
 * compounds in your stack". Kept to the one word these sentences need — this is not a
 * general pluralization utility and should not grow into one.
 */
export function pluralCompounds(n: number): string {
  return n === 1 ? 'compound' : 'compounds';
}
export function recognizedSummary(n: number): string {
  return `We recognized ${n} ${pluralCompounds(n)} in your stack and matched each to an evidence tier.`;
}

/** Evidence-tier disclosure line, always appended where a tier is shown (CLAIMS §9). */
export function tierDisclosure(params: {
  tier: TierLetter;
  rationale: string;
  lastReviewed: string;
  reviewerName: string;
}): string {
  return `Evidence Tier ${params.tier}. ${params.rationale} Last reviewed ${params.lastReviewed} by ${params.reviewerName}.`;
}

function round(n: number): number {
  return Math.round(n);
}
