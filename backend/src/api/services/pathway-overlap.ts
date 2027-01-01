// Two DIFFERENT compounds that feed the same pathway (CLAIMS_COMPLIANCE §4d, §9).
//
// This states an overlap and what it costs. It is not redundancy waste: no reviewed study tested
// NMN and NR together, so nothing here may move the score, the waste figure or the section a
// compound is placed in. It therefore never reaches the scoring engine.
//
// Two things must both hold before anything is said: the evidence database has a reviewed
// `redundant_pathway` record for the pair, and the founder has approved wording for that pair. A
// new record without wording stays silent rather than borrowing a sentence written for another.
import { SEED_COMPOUND_IDS as C } from '../../db/seed-data.js';
import { nmnNrOverlapNote } from '../../compliance/claim-templates.js';
import type { StackInteraction } from '../../scoring-engine/index.js';

/** An interaction record with what a sentence about it needs. */
export interface EvidenceInteraction extends StackInteraction {
  interactionType?: string;
  sourceShortName?: string | null;
}

export interface PathwayOverlap {
  heading: string;
  body: string;
  source_ids: string[];
}

const pairKey = (a: string, b: string) => [a, b].sort().join('|');
const APPROVED = new Map([[pairKey(C.nmn, C.nr), nmnNrOverlapNote]]);

export function findPathwayOverlaps(
  interactions: readonly EvidenceInteraction[],
  items: ReadonlyArray<{ compoundId: string | null; statedPrice: number | null }>,
): PathwayOverlap[] {
  const seen = new Set<string>();
  const found: PathwayOverlap[] = [];
  for (const i of interactions) {
    const key = pairKey(i.compoundIdA, i.compoundIdB);
    const render = APPROVED.get(key);
    if (i.interactionType !== 'redundant_pathway' || !render || !i.sourceShortName || seen.has(key)) continue;

    const a = items.filter((x) => x.compoundId === i.compoundIdA);
    const b = items.filter((x) => x.compoundId === i.compoundIdB);
    if (a.length === 0 || b.length === 0) continue;
    seen.add(key);

    // What they told us they pay, or nothing. One missing price makes the total unknown, and a
    // share of a monthly range is an assumption, not something they said.
    const prices = [...a, ...b].map((x) => x.statedPrice);
    const monthlyCost = prices.includes(null) ? null : prices.reduce<number>((sum, p) => sum + (p ?? 0), 0);
    found.push({ ...render({ source: i.sourceShortName, monthlyCost }), source_ids: i.sourceIds });
  }
  return found;
}
