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
import { supplementLimitNote } from './claim-templates.js';
import type { SourceLink } from './source-links.js';

export const DOSE_BASES = ['elemental', 'compound', 'unsure'] as const;
export type DoseBasis = (typeof DOSE_BASES)[number];

interface ElementalDose {
  /** As the sentence says it: "magnesium". */
  mineral: string;
  /** US Tolerable Upper Intake Level for adults, from supplements and medicines only. */
  limitMg: number;
  limitSource: { label: string; url: string };
}

// Zinc will need an entry too, before it gets any evidence.
const ELEMENTAL = new Map<string, ElementalDose>([
  [
    BATCH2_COMPOUND_IDS.magnesium,
    {
      mineral: 'magnesium',
      limitMg: 350,
      limitSource: {
        label: 'NIH Office of Dietary Supplements, magnesium fact sheet',
        url: 'https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/',
      },
    },
  ],
]);

export const ELEMENTAL_IDS: readonly string[] = [...ELEMENTAL.keys()];

/** Null for every compound whose dose is simply its weight. */
export function elementalDose(compoundId: string): ElementalDose | null {
  return ELEMENTAL.get(compoundId) ?? null;
}

export interface LimitNote {
  text: string;
  source: SourceLink;
}

/** The note for a total above the US limit, or null. `atLeast`: some products could not be counted. */
export function limitNote(compoundId: string, totalMg: number, atLeast: boolean): LimitNote | null {
  const e = elementalDose(compoundId);
  if (!e || totalMg <= e.limitMg) return null;
  return { text: supplementLimitNote({ mineral: e.mineral, totalMg, limitMg: e.limitMg, atLeast }), source: e.limitSource };
}
