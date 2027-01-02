// Orchestrates a stored intake into the §6 preview/report shapes: resolves evidence data
// via an injected EvidenceProvider, runs the scoring engine, and hands off to report-builder.
// Pure given the provider, so it is testable with a fake provider (no DB).
import {
  scoreStack,
  type ScoredCompoundInput,
  type ScoredItem,
  type DeliveryFormat,
} from '../../scoring-engine/index.js';
import {
  buildPreview,
  buildReport,
  sectionOf,
  type CompoundContext,
  type NoEffectItem,
  type OverlapGroup,
  type PreviewBlocker,
  type PreviewResponse,
  type RecognizedCompound,
  type ReportResponse,
} from './report-builder.js';
import { tierLetter, outcomeMismatchNote, combinedProductsNote, elementalDoseUnknownNote, NO_EFFECT_PREVIEW } from '../../compliance/claim-templates.js';
import { elementalDose, type DoseBasis } from '../../compliance/elemental-dose.js';
import { CAUTIONS, safetyNotes, type Taken } from '../../compliance/safety-notes.js';
import { noEffectText } from '../../compliance/no-effect.js';
import type { SourceLink } from '../../compliance/source-links.js';
// The affiliate-engine is firewalled from scoring; the orchestrator (this file) is the seam that
// composes scoring output with the affiliate Start section — affiliate never feeds the score.
import { buildStartSection, type RecognizedForStart } from '../../affiliate-engine/index.js';
import { splitExtras, sumMg, type Product } from './combine-products.js';
import { findPathwayOverlaps, type EvidenceInteraction } from './pathway-overlap.js';
// Same seam for article cross-links: the article-engine is firewalled from scoring, and this
// orchestrator composes its output with the scored report. Articles never feed the score.
import { buildArticleLinks, type RecognizedForArticles } from '../../article-engine/index.js';
import type { EvidenceTier, EvidenceDirection } from '../../db/schema.js';
import type { StudiedDoses } from '../../db/studied-doses.js';

/** A user's stack item as captured/confirmed (mirrors user_stack_items). */
export interface StoredStackItem {
  compoundId: string | null;
  labelDoseMg: number | null;
  deliveryFormat: DeliveryFormat | null;
  pricePaid: number | null;
  /** §4g: what the dose counts, for minerals only. Absent on sessions saved before 2027-01-01. */
  doseBasis?: DoseBasis | null;
}

/** The Safety screen's answer. One question covers pregnancy, breastfeeding, medication and conditions. The app never asks which. */
export const SAFETY_ANSWERS = ['yes', 'no', 'prefer_not_to_say'] as const;
export type SafetyAnswer = (typeof SAFETY_ANSWERS)[number];

export interface StoredIntake {
  stackItems: StoredStackItem[];
  /**
   * The monthly spend RANGE chosen on the Spend screen, or null when none was chosen.
   *
   * This and `safetyAnswer` were sent by the frontend and silently stripped by the API until
   * 2026-12-31. Optional because sessions are stored as JSON for 48 hours: one saved before the
   * change is read by the code after it, and has neither.
   */
  monthlySpend?: { low: number; high: number } | null;
  safetyAnswer?: SafetyAnswer | null;
  /**
   * The user's stated priority as a CANONICAL GOAL TAG (db/goals.ts), never a display label.
   * Null when the user stated no outcome priority — "Not sure yet" and "Simplifying my stack"
   * are choices on the Priority screen but are not outcomes, so they carry no tag and there is
   * no stated priority for a finding to mismatch.
   */
  goalTag: string | null;
}

/** Evidence resolved from scoring_parameters (+ compound) for one compound/goal pair. */
export interface ResolvedEvidence {
  canonicalName: string;
  /** The goal_tag of the parameter actually selected — which may not be the user's (§4b). */
  goalTag: string;
  /**
   * §4d routing input. NULL means NOT YET DERIVED — never "an adequate study found no
   * effect", which is the enum value `null_no_effect`. The column existed and was populated
   * from 2026-07-30 but nothing read it: repository.ts selected the row and dropped this
   * field, so a direction of null_no_effect or negative could not reach a routing decision.
   */
  directionOfEvidence: EvidenceDirection | null;
  rangeLowMg: number | null;
  rangeHighMg: number | null;
  /** Lowest and highest dose in the reviewed studies of this compound (db/studied-doses.ts). */
  studiedDoses?: StudiedDoses | null;
  /** For the user's delivery format; defaults to 1 when unknown. */
  bioavailabilityAdjustmentFactor: number;
  evidenceTier: EvidenceTier;
  contributingSourceIds: string[];
  /** The same papers, named and linked for the reader. */
  sources?: SourceLink[];
  tierRationale: string;
  lastReviewed: string;
  reviewerName: string;
  sourceShortName: string;
}

/**
 * A compound the registry knows by name and the evidence review has not reached: a row in
 * `compounds` with zero rows in `scoring_parameters` (CLAIMS_COMPLIANCE §4e).
 *
 * IT CARRIES A NAME AND NOTHING ELSE, ON PURPOSE. §4e forbids assigning such a compound a tier,
 * a studied range, a direction of evidence, or "a default or placeholder grade of any kind", so
 * this type cannot express one. That is the enforcement: it is not possible to route one of
 * these into Stop/Adjust/Keep or into a tier count without first inventing a field that does
 * not exist here, which is a visible change rather than a silent default.
 */
export interface UnreviewedCompound {
  compoundId: string;
  canonicalName: string;
}

export interface EvidenceProvider {
  /** Resolve evidence for each compound; missing compounds are simply absent from the map. */
  resolve(compoundIds: string[], goalTag: string | null): Promise<Map<string, ResolvedEvidence>>;
  /**
   * Compounds that exist in `compounds` but have no scoring parameter (§4e).
   *
   * Before 2026-08-05 there was no such method and no caller: `repository.ts` hit
   * `if (p == null) continue;` and the compound left the pipeline entirely — absent from
   * `recognized_compounds`, absent from every action section, and absent from the Preview's
   * count, while its spend was quietly excluded from an SEI still presented as covering the
   * stack. Proven against the real assembly path: a stack of NMN $40 + Creatine $20 reported
   * "We recognized 1 compound", an SEI of 80 and no mention of creatine anywhere.
   */
  unreviewed(compoundIds: string[]): Promise<UnreviewedCompound[]>;
  /** Interactions among the given compounds (from interaction_records). */
  interactions(compoundIds: string[]): Promise<EvidenceInteraction[]>;
}

export interface AssessmentOutputs {
  preview: PreviewResponse;
  report: ReportResponse;
}

/** Signed % of effective dose vs studied range (negative = below). 0 within/unknown. */
function percentDelta(effectiveDose: number, low: number | null, high: number | null): number {
  if (low == null || high == null) return 0;
  if (effectiveDose >= low && effectiveDose <= high) return 0;
  if (effectiveDose < low) return -Math.round((1 - effectiveDose / low) * 100);
  return Math.round(((effectiveDose - high) / high) * 100);
}

/** The price the user gave for this item, or null. "$0" is not a price anyone paid. */
function statedPrice(item: StoredStackItem): number | null {
  return item.pricePaid != null && item.pricePaid > 0 ? item.pricePaid : null;
}

/**
 * What one item WITHOUT a price is taken to cost, from the monthly range (TECH_DOCS §2 Step 0).
 *
 * Stated prices are facts and are used as given; only what is left of the range is shared, and
 * evenly, because nothing the user told us favours one item over another. It is shared across
 * EVERY unpriced item — unreviewed and unrecognized ones included — because the range was their
 * whole supplement spend. Dividing by the scored items alone would charge the entire bill to
 * whichever few compounds we happen to have reviewed, and inflate their waste.
 *
 * Null when there is no range, nothing to share it among, or nothing left of it.
 */
function unpricedShare(intake: StoredIntake): { low: number; high: number } | null {
  const range = intake.monthlySpend;
  if (range == null) return null;
  const unpriced = intake.stackItems.filter((s) => statedPrice(s) == null).length;
  if (unpriced === 0) return null;
  const stated = intake.stackItems.reduce((sum, s) => sum + (statedPrice(s) ?? 0), 0);
  const high = (range.high - stated) / unpriced;
  if (high <= 0) return null;
  return { low: Math.max(0, (range.low - stated) / unpriced), high };
}

export async function assembleAssessment(
  intake: StoredIntake,
  provider: EvidenceProvider,
): Promise<AssessmentOutputs> {
  const compoundIds = intake.stackItems
    .map((s) => s.compoundId)
    .filter((id): id is string => id != null);
  const evidence = await provider.resolve(compoundIds, intake.goalTag);

  // CLAIMS_COMPLIANCE §4b. Computed here because this is the only layer that knows BOTH the
  // user's stated priority and which parameter the provider actually selected; every surface
  // below then renders the same sentence instead of re-deriving it.
  const mismatchFor = (ev: ResolvedEvidence): string | null =>
    outcomeMismatchNote({
      compound: ev.canonicalName,
      chosenGoalTag: intake.goalTag,
      selectedGoalTag: ev.goalTag,
    });

  // Recognized = every matched compound we have evidence for, WHETHER OR NOT a dose was
  // given (deduped). This is what the Preview lists as "recognized" and is deliberately
  // separate from whether we can SCORE the compound (which also needs a dose). Without this
  // split, a recognized-but-doseless compound (e.g. "TMG 500" with no unit) would vanish and
  // the Preview would wrongly say "couldn't recognize any compounds."
  // §4e: compounds in the registry that the evidence review has not reached. Resolved
  // alongside the evidence, not instead of it — a compound is in exactly one of the two sets.
  const unreviewedList = await provider.unreviewed(compoundIds);
  const unreviewedById = new Map(unreviewedList.map((u) => [u.compoundId, u]));

  const recognizedMap = new Map<string, RecognizedCompound>();
  for (const item of intake.stackItems) {
    if (!item.compoundId || recognizedMap.has(item.compoundId)) continue;
    const ev = evidence.get(item.compoundId);
    if (ev) {
      recognizedMap.set(item.compoundId, {
        compound_id: item.compoundId,
        canonical_name: ev.canonicalName,
        evidence_tier: tierLetter(ev.evidenceTier),
        // §4h: the finding names its own outcomes and shows no dose range, which is what the §4b
        // sentence is about.
        ...(noEffectText(item.compoundId, ev.directionOfEvidence)
          ? { outcome_mismatch_note: null, finding_note: NO_EFFECT_PREVIEW }
          : { outcome_mismatch_note: mismatchFor(ev), finding_note: null }),
      });
      continue;
    }
    // Recognized, unreviewed. It belongs in the Preview's recognized list — that is the whole
    // point of §4e — but with no tier and no §4b note, because both are statements about
    // evidence this compound has none of.
    const un = unreviewedById.get(item.compoundId);
    if (!un) continue;
    recognizedMap.set(item.compoundId, {
      compound_id: item.compoundId,
      canonical_name: un.canonicalName,
      evidence_tier: null,
      outcome_mismatch_note: null,
      finding_note: null,
    });
  }
  const recognized = [...recognizedMap.values()];

  // Deduped, in first-seen order, for the report's "Not yet reviewed" list.
  const notYetReviewed: UnreviewedCompound[] = [];
  const seenUnreviewed = new Set<string>();
  for (const item of intake.stackItems) {
    if (!item.compoundId || seenUnreviewed.has(item.compoundId)) continue;
    const un = unreviewedById.get(item.compoundId);
    if (!un || evidence.has(item.compoundId)) continue;
    seenUnreviewed.add(item.compoundId);
    notYetReviewed.push(un);
  }

  // §4h: nutrients whose trials found no effect. One entry per compound, whatever the dose, and never
  // part of the score, the waste figure or an action section.
  const noEffect: NoEffectItem[] = [];
  for (const [compoundId, ev] of evidence) {
    const text = noEffectText(compoundId, ev.directionOfEvidence);
    if (!text) continue;
    const mine = intake.stackItems.filter((s) => s.compoundId === compoundId);
    const prices = mine.map(statedPrice);
    noEffect.push({
      compoundId,
      evidence: ev,
      text,
      monthlyCost: prices.includes(null) ? null : prices.reduce<number>((sum, p) => sum + (p ?? 0), 0),
    });
  }
  const isNoEffect = new Set(noEffect.map((n) => n.compoundId));

  // Scorable products: a matched compound, an interpretable dose, and resolved evidence, by compound.
  interface Entry extends Product { stated: number | null }
  const entries = new Map<string, Entry[]>();
  const share = unpricedShare(intake);
  const shareMid = share ? (share.low + share.high) / 2 : 0;
  const unclearDose = new Set<string>();
  const unreadDoses = new Map<string, number>();
  for (const item of intake.stackItems) {
    const id = item.compoundId;
    if (!id || !evidence.has(id) || isNoEffect.has(id)) continue;
    if (item.labelDoseMg == null) {
      unreadDoses.set(id, (unreadDoses.get(id) ?? 0) + 1);
      continue;
    }
    // §4g: a mineral dose counts only once the user has said it is the mineral itself.
    if (elementalDose(id) && item.doseBasis !== 'elemental') {
      unclearDose.add(id);
      continue;
    }
    const stated = statedPrice(item);
    (entries.get(id) ?? entries.set(id, []).get(id)!).push({ doseMg: item.labelDoseMg, stated, dollars: stated ?? shareMid });
  }

  // One row per compound, on everything taken of it together (§4d). Extras get a row of their own.
  interface Row { compoundId: string; ev: ResolvedEvidence; products: Entry[]; doseMg: number; isExtra: boolean }
  const rows: Row[] = [];
  const extraRows: Row[] = [];
  for (const [compoundId, products] of entries) {
    const ev = evidence.get(compoundId)!;
    const { kept, extra } = splitExtras(products, { lowMg: ev.rangeLowMg, highMg: ev.rangeHighMg, studiedHighMg: ev.studiedDoses?.highMg ?? null });
    rows.push({ compoundId, ev, products: kept, doseMg: sumMg(kept), isExtra: false });
    for (const e of extra) extraRows.push({ compoundId, ev, products: [e], doseMg: sumMg(products), isExtra: true });
  }
  rows.push(...extraRows);

  const inputsAt = (unpriced: number): ScoredCompoundInput[] =>
    rows.map(({ compoundId, ev, products, doseMg, isExtra }) => ({
      compoundId,
      canonicalName: ev.canonicalName,
      labelDoseMg: doseMg,
      deliveryFormat: 'standard_capsule',
      dollarsSpent: products.reduce((sum, p) => sum + (p.stated ?? unpriced), 0),
      rangeLowMg: ev.rangeLowMg,
      rangeHighMg: ev.rangeHighMg,
      studiedLowMg: ev.studiedDoses?.lowMg ?? null,
      studiedHighMg: ev.studiedDoses?.highMg ?? null,
      bioavailabilityAdjustmentFactor: ev.bioavailabilityAdjustmentFactor,
      evidenceTier: ev.evidenceTier,
      contributingSourceIds: ev.contributingSourceIds,
      // Two different compounds on one pathway (NMN and NR) are never extras of each other: that would
      // count one of them as waste, which no reviewed study supports. See pathway-overlap.ts.
      isExtra,
    }));
  // The midpoint of the share weights the composite; its ends set the ends of the waste range, below.
  const inputs = inputsAt(shareMid);
  /** What the user said this row costs, or null when any product in it has no price of its own. */
  const priceOf = (row: Row) => (row.products.some((p) => p.stated == null) ? null : row.products.reduce((sum, p) => sum + p.stated!, 0));

  const interactions = await provider.interactions(compoundIds);
  // Keyed on the compounds entered, not on the ones scored: an overlap does not need a dose.
  const pathwayOverlaps = findPathwayOverlaps(
    interactions,
    intake.stackItems.map((item) => ({ compoundId: item.compoundId, statedPrice: statedPrice(item) })),
  );
  const midpoint = scoreStack(inputs, interactions);
  const usesShare = share != null && rows.some((row) => priceOf(row) == null);

  // With a spend RANGE the waste range has to span it: the low end is the waste if they spend the
  // least the range allows, the high end if they spend the most. Scoring at each end reuses the
  // engine's own waste rules instead of restating them here.
  const wasteWithShareAt = (dollars: number) => scoreStack(inputsAt(dollars), interactions).waste;
  const result = usesShare
    ? {
        ...midpoint,
        waste: {
          ...midpoint.waste,
          annualLow: wasteWithShareAt(share.low).annualLow,
          annualHigh: wasteWithShareAt(share.high).annualHigh,
        },
      }
    : midpoint;

  const scored: ScoredItem[] = inputs.map((item, i) => ({ item, sub: result.subScores[i] }));

  const [unclearId] = unclearDose;
  const doseNotice = unclearId
    ? elementalDoseUnknownNote({ mineral: elementalDose(unclearId)!.mineral, partly: entries.has(unclearId) })
    : null;

  // §4i. Everything taken of one compound is added up, reviewed or not, scored or not.
  const taken = new Map<string, Taken>();
  for (const item of intake.stackItems) {
    const id = item.compoundId;
    const ev = id ? evidence.get(id) : undefined;
    const name = ev?.canonicalName ?? (id ? unreviewedById.get(id)?.canonicalName : undefined);
    if (!id || !name) continue;
    const counted = elementalDose(id) && item.doseBasis !== 'elemental' ? null : item.labelDoseMg;
    const t = taken.get(id);
    taken.set(id, {
      compoundId: id,
      name,
      totalMg: Number(((t?.totalMg ?? 0) + (counted ?? 0)).toPrecision(12)),
      partial: (t?.partial ?? false) || counted == null,
      topMg: ev?.rangeHighMg == null ? null : Math.max(ev.rangeHighMg, ev.studiedDoses?.highMg ?? 0),
    });
  }
  const { notes, tooHigh } = safetyNotes([...taken.values()]);

  const contexts: CompoundContext[] = scored.map((s, i) => {
    const row = rows[i];
    const { ev, compoundId } = row;
    const own = row.products[0];
    return {
      input: s.item,
      sub: s.sub,
      statedPrice: priceOf(row),
      extra: row.isExtra ? { productMg: own.doseMg, totalMg: row.doseMg, restMg: rows.find((r) => r.compoundId === compoundId)!.doseMg } : null,
      combinedNote: row.isExtra ? null : combinedProductsNote({ counted: row.products.length, unread: unreadDoses.get(compoundId) ?? 0 }),
      tierRationale: ev.tierRationale,
      lastReviewed: ev.lastReviewed,
      reviewerName: ev.reviewerName,
      sourceShortName: ev.sourceShortName,
      sources: ev.sources ?? [],
      percentDelta: percentDelta(s.sub.effectiveDoseMg, s.item.rangeLowMg, s.item.rangeHighMg),
      outcomeMismatchNote: mismatchFor(ev),
      directionOfEvidence: ev.directionOfEvidence,
    };
  });

  // Overlap groups: the same compound in more than one product. A fact about the stack, not waste.
  const overlaps: OverlapGroup[] = [...entries].flatMap(([id, products]) => {
    if (products.length < 2) return [];
    // The sentence says what they ARE spending, so it takes stated prices only. One product
    // without a price makes the total unknown, not smaller.
    const total = products.some((p) => p.stated == null) ? null : products.reduce((sum, p) => sum + p.stated!, 0);
    return [{ sharedIngredient: evidence.get(id)!.canonicalName, productCount: products.length, approxMonthlyCost: total }];
  });

  // Spend is known for the scored compounds when any of them carries a price or a share.
  const spendKnown = inputs.some((i) => i.dollarsSpent > 0);
  const blockedBy: PreviewBlocker | null =
    // 'review' also covers a stack where all we reviewed is §4h: no dose would unlock a score.
    inputs.length === 0 ? (evidence.size === isNoEffect.size ? 'review' : 'dose') : spendKnown ? null : 'spend';

  // Start section. Products are offered only for compounds in the report, and a finding can only take one
  // away (CLAIMS §6): none for a compound under Stop, none for one whose dose is already too high, and none
  // that carries a caution when the person said they are pregnant, on a medication or have a condition.
  // The engine still receives nothing but the compounds that are left.
  const offered = new Set(
    contexts
      .filter((c) => !c.extra && sectionOf(c) !== 'stop')
      .map((c) => c.input.compoundId)
      .filter((id) => !tooHigh.has(id) && !(intake.safetyAnswer === 'yes' && CAUTIONS.has(id))),
  );
  const recognizedForStart: RecognizedForStart[] = contexts
    .filter((c) => offered.has(c.input.compoundId))
    .map((c) => ({
      compoundId: c.input.compoundId,
      canonicalName: c.input.canonicalName,
      evidenceTier: tierLetter(c.input.evidenceTier),
    }));
  const startSection = buildStartSection(recognizedForStart);

  // Article links: keyed off the same in-report compounds. Selection takes ONLY the compound
  // identity — no score, dose, tier, or dollar figure is passed in, so an article cannot
  // influence any number above (TECH_DOCS §4; enforced structurally by the firewall).
  const recognizedForArticles: RecognizedForArticles[] = contexts.map((c) => ({
    compoundId: c.input.compoundId,
    canonicalName: c.input.canonicalName,
  }));
  const allArticles = buildArticleLinks(recognizedForArticles);
  // Roundups recommend products, so they follow the product links.
  const articleLinks = { ...allArticles, start_roundups: allArticles.start_roundups.filter((g) => offered.has(g.compound_id)) };

  // §4e coverage. `scored` counts DISTINCT compounds behind the SEI, not stack items, so two
  // products of one compound do not inflate it. `total` is every compound the user ENTERED,
  // which is what the sentence says: reviewed, unreviewed, and the ones we could not recognize.
  // Unrecognized items used to be dropped before they got here, so a stack of NMN plus two things
  // we do not know was scored on NMN alone with nothing said about the other two.
  const scoredCompoundIds = new Set(contexts.map((c) => c.input.compoundId));
  const unrecognized = intake.stackItems.filter(
    (s) => s.compoundId == null || !recognizedMap.has(s.compoundId),
  ).length;
  const coverage = { scored: scoredCompoundIds.size, total: recognized.length + unrecognized };

  return {
    preview: buildPreview(recognized, contexts, result, overlaps, { blockedBy, coverage, usesShare, pathwayOverlaps, doseNotice, safetyNotes: notes }),
    report: buildReport(contexts, result, startSection, articleLinks, {
      notYetReviewed,
      coverage,
      recognizedCount: recognized.length,
      reviewedCount: recognized.filter((r) => r.evidence_tier != null).length,
      spendKnown,
      usesShare,
      safetyAnswer: intake.safetyAnswer ?? null,
      pathwayOverlaps,
      doseNotice,
      safetyNotes: notes,
      noEffect,
    }),
  };
}
