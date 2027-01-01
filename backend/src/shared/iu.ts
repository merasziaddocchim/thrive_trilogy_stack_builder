// International Units, for the compounds where one IU is a fixed weight.
//
// An IU measures biological activity, so it means a different weight for every substance and there is
// no general conversion. A compound is listed here only with its own published factor. Everything else
// stays unconverted: a dose we cannot express is missing data, never a guess.
//
// Vitamin D: 1 mcg = 40 IU (NIH Office of Dietary Supplements, vitamin D fact sheet).
import { BATCH2_COMPOUND_IDS } from '../db/seed-data.js';

const IU_PER_MG = new Map<string, number>([[BATCH2_COMPOUND_IDS.vitaminD3, 40_000]]);

export function iuToMg(compoundId: string | null | undefined, iu: number): number | null {
  const perMg = compoundId ? IU_PER_MG.get(compoundId) : undefined;
  return perMg ? iu / perMg : null;
}

/** Whole IU, so a round dose reads back as it was entered. */
export function mgToIu(compoundId: string, mg: number): number | null {
  const perMg = IU_PER_MG.get(compoundId);
  return perMg ? Math.round(mg * perMg) : null;
}
