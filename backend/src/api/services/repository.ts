// DB-backed EvidenceProvider + compound loader (Drizzle/Postgres). This is the production
// data path the routes use. The `db` client is imported lazily inside each function so this
// module (and the routes that import it) can load without DATABASE_URL set — only an actual
// query needs the database.
//
// UNTESTED END-TO-END in this environment: there is no DATABASE_URL and no seeded evidence
// data here, so these queries are type-checked and logically wired but not exercised against
// a live DB. The pure layers above them (scoring-engine, report-builder, assessment-service)
// are fully unit-tested.
import { and, eq, inArray } from 'drizzle-orm';
import type { EvidenceProvider, ResolvedEvidence, UnreviewedCompound } from './assessment-service.js';
import type { EvidenceInteraction } from './pathway-overlap.js';
import type { CompoundRef } from '../../intake-parser/index.js';
import { selectParameter } from '../../db/goals.js';
import { studiedDoses } from '../../db/studied-doses.js';
import { sourceLinks } from '../../compliance/source-links.js';
import { ELEMENTAL_IDS } from '../../compliance/elemental-dose.js';

// Reviewer identity for E-E-A-T attribution (mirrors the frontend REVIEWER constant).
const REVIEWER_NAME = 'Ziad Meras';

async function getDb() {
  const { db } = await import('../../db/client.js');
  return db;
}

export const dbEvidenceProvider: EvidenceProvider = {
  async resolve(compoundIds, goalTag) {
    const map = new Map<string, ResolvedEvidence>();
    if (compoundIds.length === 0) return map;

    const db = await getDb();
    const { scoringParameters, compounds, sources, doseRecords } = await import('../../db/schema.js');

    const params = await db
      .select()
      .from(scoringParameters)
      .where(inArray(scoringParameters.compoundId, compoundIds))
      // The ORDER BY does not decide the selection — selectParameter() is order-independent and
      // db/select-parameter.test.ts proves it across every permutation. It is here so the query
      // itself is deterministic, because an unordered SELECT is what let row order silently
      // decide a user's Evidence Tier before 2026-08-01.
      .orderBy(scoringParameters.compoundId, scoringParameters.goalTag);

    const compoundRows = await db
      .select()
      .from(compounds)
      .where(inArray(compounds.compoundId, compoundIds));
    const nameById = new Map(compoundRows.map((c) => [c.compoundId, c.canonicalName]));

    const cited = [...new Set(params.flatMap((p) => p.contributingSourceIds))];
    const papers = new Map(
      (cited.length ? await db.select().from(sources).where(inArray(sources.sourceId, cited)) : []).map((s) => [s.sourceId, s]),
    );

    // Every reviewed study of the compound, whatever outcome it measured.
    const doses = await db
      .select({ compoundId: doseRecords.compoundId, studiedDoseMinMg: doseRecords.studiedDoseMinMg, studiedDoseMaxMg: doseRecords.studiedDoseMaxMg })
      .from(doseRecords)
      .innerJoin(sources, eq(sources.sourceId, doseRecords.sourceId))
      .where(and(inArray(doseRecords.compoundId, compoundIds), eq(sources.extractionStatus, 'human_reviewed')));

    for (const id of compoundIds) {
      const forCompound = params.filter((p) => p.compoundId === id);
      // CLAIMS_COMPLIANCE §4b: exact goal match, else highest Evidence Tier, ties by goal_tag
      // ascending. Never "whichever row came back first".
      const p = selectParameter(forCompound, goalTag);
      if (p == null) continue;

      // A readable short source name for dose-comparison copy: first contributing citation.
      const first = papers.get(p.contributingSourceIds[0]);
      const sourceShortName = first ? shortCitation(first.citation) : 'reviewed research';

      map.set(id, {
        canonicalName: nameById.get(id) ?? 'Unknown compound',
        // The outcome this evidence was actually established for — not necessarily the one the
        // user asked about. Carried up so the mismatch can be disclosed (§4b).
        goalTag: p.goalTag,
        // §4d routing input. Carried through as-is, INCLUDING null: an absent direction means
        // "not yet derived" and must stay distinguishable from the `null_no_effect` value.
        directionOfEvidence: p.directionOfEvidence,
        rangeLowMg: p.recommendedRangeLowMg,
        rangeHighMg: p.recommendedRangeHighMg,
        studiedDoses: studiedDoses(doses.filter((d) => d.compoundId === id)),
        bioavailabilityAdjustmentFactor: p.bioavailabilityAdjustmentFactor ?? 1,
        evidenceTier: p.evidenceTier,
        contributingSourceIds: p.contributingSourceIds,
        sources: sourceLinks(p.contributingSourceIds, papers),
        tierRationale: p.evidenceTierRationale ?? '',
        lastReviewed: p.lastReviewedDate ? p.lastReviewedDate.toISOString().slice(0, 10) : '',
        reviewerName: REVIEWER_NAME,
        sourceShortName,
      });
    }
    return map;
  },

  /**
   * CLAIMS_COMPLIANCE §4e — compounds that exist in `compounds` but have NO scoring parameter.
   *
   * This is the other half of `resolve()`. Up there, `if (p == null) continue;` drops a compound
   * with no parameter from the evidence map; before this method existed nothing picked it back
   * up, so the compound vanished from the entire pipeline while its spend was excluded from an
   * SEI still presented as covering the stack. The two are exact complements: a compound the
   * user entered appears in `resolve()`'s map or in this list, never both and never neither.
   *
   * Returns a name and an id, nothing more. §4e forbids a tier, a range or "a default or
   * placeholder grade of any kind", and the shape is what makes that unrepresentable.
   */
  async unreviewed(compoundIds): Promise<UnreviewedCompound[]> {
    if (compoundIds.length === 0) return [];

    const db = await getDb();
    const { scoringParameters, compounds } = await import('../../db/schema.js');

    const params = await db
      .select({ compoundId: scoringParameters.compoundId })
      .from(scoringParameters)
      .where(inArray(scoringParameters.compoundId, compoundIds));
    const hasParameter = new Set(params.map((p) => p.compoundId));

    const rows = await db
      .select({ compoundId: compounds.compoundId, canonicalName: compounds.canonicalName })
      .from(compounds)
      .where(inArray(compounds.compoundId, compoundIds));

    // A compound with NO row in `compounds` at all is not unreviewed — it is unknown, and the
    // parser would not have produced an id for it. Only rows that exist and lack a parameter.
    return rows
      .filter((r) => !hasParameter.has(r.compoundId))
      .map((r) => ({ compoundId: r.compoundId, canonicalName: r.canonicalName }));
  },

  async interactions(compoundIds): Promise<EvidenceInteraction[]> {
    if (compoundIds.length === 0) return [];
    const db = await getDb();
    const { interactionRecords, sources } = await import('../../db/schema.js');
    const rows = await db
      .select({ record: interactionRecords, citation: sources.citation })
      .from(interactionRecords)
      .leftJoin(sources, eq(sources.sourceId, interactionRecords.sourceId))
      .where(
        and(
          inArray(interactionRecords.compoundIdA, compoundIds),
          inArray(interactionRecords.compoundIdB, compoundIds),
        ),
      );
    return rows.map(({ record: r, citation }) => ({
      compoundIdA: r.compoundIdA,
      compoundIdB: r.compoundIdB,
      severity: r.severity,
      mechanismNote: r.mechanismNote,
      sourceIds: [r.sourceId],
      interactionType: r.interactionType,
      sourceShortName: citation ? shortCitation(citation) : null,
    }));
  },
};

/** Load the compound registry for the intake parser to match against. */
export async function loadCompoundRefs(): Promise<CompoundRef[]> {
  const db = await getDb();
  const { compounds } = await import('../../db/schema.js');
  const rows = await db.select().from(compounds);
  return rows.map((c) => ({
    compoundId: c.compoundId,
    canonicalName: c.canonicalName,
    aliases: c.aliases ?? [],
    // Null stays null: a compound with no literature-established unit must not have one
    // inferred (CLAIMS_COMPLIANCE §4b).
    defaultUnit: c.defaultUnit,
  }));
}

/**
 * Of these compounds, the minerals whose dose basis matters (§4g): the ones we have evidence for. A
 * mineral we cannot score yet is not asked about, because nothing would use the answer.
 */
export async function scoredElementalIds(ids: ReadonlyArray<string | null>): Promise<Set<string>> {
  const minerals = ELEMENTAL_IDS.filter((id) => ids.includes(id));
  if (minerals.length === 0) return new Set();
  const db = await getDb();
  const { scoringParameters } = await import('../../db/schema.js');
  const rows = await db
    .select({ id: scoringParameters.compoundId })
    .from(scoringParameters)
    .where(inArray(scoringParameters.compoundId, minerals));
  return new Set(rows.map((r) => r.id));
}

export function shortCitation(citation: string): string {
  // Keep the leading author/year-ish fragment for copy; full citation lives in the registry.
  return citation.split(/[.;]/)[0].slice(0, 60).trim();
}
