// "No added benefit found": nutrients the body needs, where good trials of taking EXTRA found no
// effect (CLAIMS_COMPLIANCE §4h).
//
// §4d sends a null finding to Stop. For a nutrient that is more than the trials showed. They tested
// extra amounts, often in people who had enough, and we do not know the reader's level. So these are
// listed apart, outside the score and the waste figure: whether the money is wasted depends on
// something we cannot see. A null finding on a compound the body does NOT need still goes to Stop.
//
// A compound belongs here only with its own founder-approved sentences. no-effect.test.ts fails if
// evidence with a null or negative direction is ever added without a decision about how to say it.
import { BATCH2_COMPOUND_IDS } from '../db/seed-data.js';
import type { EvidenceDirection } from '../db/schema.js';
import { vitaminDNoEffect } from './claim-templates.js';
import type { SourceLink } from './source-links.js';

export interface NoEffectText {
  /** What the studies looked at, and that they found nothing. */
  finding: string;
  /** Who they studied, and who this does not speak to. */
  context: string;
  /** A source the context relies on that is not one of the contributing papers. */
  reference: SourceLink;
}

const TEXTS = new Map<string, () => NoEffectText>([[BATCH2_COMPOUND_IDS.vitaminD3, vitaminDNoEffect]]);

/** The approved text when this compound's evidence is "no effect" and it has one; otherwise null. */
export function noEffectText(compoundId: string, direction: EvidenceDirection | null): NoEffectText | null {
  return direction === 'null_no_effect' ? (TEXTS.get(compoundId)?.() ?? null) : null;
}
