// US Tolerable Upper Intake Levels for adults, stated when a stack goes over one (CLAIMS_COMPLIANCE
// §4g, §4h, §4i). A published fact with its source. It moves no score and tells nobody what to take.
import { BATCH2_COMPOUND_IDS } from '../db/seed-data.js';
import { mgToIu } from '../shared/iu.js';
import { nutrientLimitNote, supplementLimitNote, vitaminDLimitNote } from './claim-templates.js';
import type { SourceLink } from './source-links.js';

export interface LimitNote {
  text: string;
  source: SourceLink;
}

interface Limit {
  /** The note for this total, or null when it is within the limit. */
  text: (totalMg: number, atLeast: boolean) => string | null;
  source: SourceLink;
}

const nih = (nutrient: string, page: string): SourceLink => ({
  label: `NIH Office of Dietary Supplements, ${nutrient} fact sheet`,
  url: `https://ods.od.nih.gov/factsheets/${page}-HealthProfessional/`,
});

export const MAGNESIUM_LIMIT_MG = 350; // from supplements and medicines only
export const VITAMIN_D_LIMIT_IU = 4000; // from every source, food included
// From every source. The fact sheets refuse automated reading, so the founder checks these three by eye.
export const ZINC_LIMIT_MG = 40;
export const SELENIUM_LIMIT_MCG = 400;
export const VITAMIN_C_LIMIT_MG = 2000;

const tidy = (n: number) => Number(n.toPrecision(6));

const LIMITS = new Map<string, Limit>([
  [
    BATCH2_COMPOUND_IDS.magnesium,
    {
      text: (totalMg, atLeast) =>
        totalMg > MAGNESIUM_LIMIT_MG
          ? supplementLimitNote({ mineral: 'magnesium', totalMg, limitMg: MAGNESIUM_LIMIT_MG, atLeast })
          : null,
      source: nih('magnesium', 'Magnesium'),
    },
  ],
  [
    BATCH2_COMPOUND_IDS.vitaminD3,
    {
      text: (totalMg, atLeast) => {
        const totalIu = mgToIu(BATCH2_COMPOUND_IDS.vitaminD3, totalMg);
        return totalIu != null && totalIu > VITAMIN_D_LIMIT_IU
          ? vitaminDLimitNote({ totalIu, limitIu: VITAMIN_D_LIMIT_IU, atLeast })
          : null;
      },
      source: nih('vitamin D', 'VitaminD'),
    },
  ],
  [
    BATCH2_COMPOUND_IDS.zinc,
    {
      text: (mg, atLeast) =>
        mg > ZINC_LIMIT_MG
          ? nutrientLimitNote({ nutrient: 'zinc', total: `${tidy(mg)} mg`, limit: `${ZINC_LIMIT_MG} mg`, atLeast, compoundWeight: 'zinc gluconate' })
          : null,
      source: nih('zinc', 'Zinc'),
    },
  ],
  [
    BATCH2_COMPOUND_IDS.selenium,
    {
      text: (mg, atLeast) =>
        tidy(mg * 1000) > SELENIUM_LIMIT_MCG
          ? nutrientLimitNote({ nutrient: 'selenium', total: `${tidy(mg * 1000)} mcg`, limit: `${SELENIUM_LIMIT_MCG} mcg`, atLeast })
          : null,
      source: nih('selenium', 'Selenium'),
    },
  ],
  [
    BATCH2_COMPOUND_IDS.vitaminC,
    {
      text: (mg, atLeast) =>
        mg > VITAMIN_C_LIMIT_MG
          ? nutrientLimitNote({ nutrient: 'vitamin C', total: `${tidy(mg)} mg`, limit: `${VITAMIN_C_LIMIT_MG} mg`, atLeast })
          : null,
      source: nih('vitamin C', 'VitaminC'),
    },
  ],
]);

/** `atLeast`: some products of this compound could not be counted, so the total is a minimum. */
export function limitNote(compoundId: string, totalMg: number, atLeast: boolean): LimitNote | null {
  const limit = LIMITS.get(compoundId);
  const text = limit?.text(totalMg, atLeast);
  return limit && text ? { text, source: limit.source } : null;
}
