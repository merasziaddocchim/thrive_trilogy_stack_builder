// Minerals whose studied doses count the mineral itself ("elemental"), not the compound carrying it.
//
// Pure magnesium glycinate is about 14% magnesium, so "1000 mg" can mean 1000 mg or 141 mg. Nobody
// can tell which from the entry, and guessing would put a wrong dose in front of a user. The Confirm
// screen asks. Until the answer is "the mineral itself", the dose is not compared or scored.
//
// NOTHING IS CONVERTED. Labels name mixtures, hydrates and blends, so a percentage would be another
// guess. US labels must state the mineral's own weight in the Supplement Facts box (21 CFR 101.36),
// so the user is sent there instead.
//
// This stays invisible while a listed compound has no evidence: see scoredElementalIds().
import { BATCH2_COMPOUND_IDS } from '../db/seed-data.js';

export const DOSE_BASES = ['elemental', 'compound', 'unsure'] as const;
export type DoseBasis = (typeof DOSE_BASES)[number];

interface ElementalDose {
  /** As the sentence says it: "magnesium". */
  mineral: string;
}

// Zinc will need an entry too, before it gets any evidence.
const ELEMENTAL = new Map<string, ElementalDose>([[BATCH2_COMPOUND_IDS.magnesium, { mineral: 'magnesium' }]]);

export const ELEMENTAL_IDS: readonly string[] = [...ELEMENTAL.keys()];

/** Null for every compound whose dose is simply its weight. */
export function elementalDose(compoundId: string): ElementalDose | null {
  return ELEMENTAL.get(compoundId) ?? null;
}
