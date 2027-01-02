// Papers added to compounds that are already live, and corrections to their records.
//
// A pack (evidence-pack.ts) brings a whole new compound. This is for the rest: one more paper behind a
// result that exists. The same lock applies. While `signOff` is null nothing here is loaded anywhere, and
// the app keeps showing what it shows today.
//
// RANGE ENDS, prepared 2027-01-02, NOT YET CHECKED BY THE FOUNDER. Four ends of the ranges we compare
// with had no paper on file: NR from 300 mg, resveratrol to 500 mg, TMG from 1500 mg, and TMG to 5000 mg
// for training. One trial is added for each. No range, tier or direction changes, and a test re-derives
// them. Read from the PubMed abstracts only. To sign off: check the four papers, then set the date.
import { reviewState } from './evidence-pack.js';
import { SEED_COMPOUND_IDS as C, SEED_SOURCE_IDS } from './seed-data.js';
import type { doseRecords, sources } from './schema.js';

export interface EvidenceUpdate {
  name: string;
  /** The day the founder finished checking the papers. Null = not signed off, so never loaded. */
  signOff: Date | null;
  sources: (typeof sources.$inferInsert)[];
  doseRecords: (typeof doseRecords.$inferInsert)[];
  /** Papers added to an existing result. `rationale` replaces the text shown with its tier; absent = unchanged. */
  parameters: Array<{ compoundId: string; goalTag: string; addSourceIds: string[]; rationale?: string }>;
  /** Facts about a paper already on file that were wrong. */
  sampleSizes: Array<{ sourceId: string; sampleSize: number }>;
}

export const RANGE_ENDS_SIGN_OFF: Date | null = null;

const S = {
  conze2019: '50000000-0000-4000-8000-000000001001',
  bo2016: '50000000-0000-4000-8000-000000001002',
  olthof2003: '50000000-0000-4000-8000-000000001003',
  zawieja2023: '50000000-0000-4000-8000-000000001004',
} as const;

const review = { ...reviewState(RANGE_ENDS_SIGN_OFF), studyType: 'RCT' as const, journalTier: 'tier_2_peer_reviewed' as const };
const extraction = { deliveryFormat: null, extractionMethod: 'ai_extracted_pubmed', reviewDate: RANGE_ENDS_SIGN_OFF };
const record = (n: number) => `d0000000-0000-4000-8000-00000000100${n}`;

export const RANGE_ENDS: EvidenceUpdate = {
  name: 'range-ends',
  signOff: RANGE_ENDS_SIGN_OFF,
  sources: [
    {
      sourceId: S.conze2019,
      citation:
        'Conze D, et al. Safety and metabolism of long-term administration of NIAGEN (nicotinamide riboside chloride) in a randomized, double-blind, placebo-controlled clinical trial of healthy overweight adults. Sci Rep. 2019;9(1):9772.',
      doiOrUrl: 'https://doi.org/10.1038/s41598-019-46120-z',
      sampleSize: null,
      populationMatch: 'general_healthy_adult',
      publicationDate: new Date('2019-07-05'),
      ...review,
      reviewNotes: 'Abstract only. The abstract does not give the number of participants, so it is left empty rather than guessed.',
    },
    {
      sourceId: S.bo2016,
      citation:
        'Bo S, et al. Six months of resveratrol supplementation has no measurable effect in type 2 diabetic patients. A randomized, double blind, placebo-controlled trial. Pharmacol Res. 2016;111:896-905.',
      doiOrUrl: 'https://doi.org/10.1016/j.phrs.2016.08.010',
      sampleSize: 192,
      populationMatch: 'clinical_condition',
      publicationDate: new Date('2016-09-01'),
      ...review,
      reviewNotes: 'Abstract only. Total cholesterol and triglycerides rose slightly at 500 mg. Recorded as no effect, which is the authors\' conclusion.',
    },
    {
      sourceId: S.olthof2003,
      citation:
        'Olthof MR, et al. Low dose betaine supplementation leads to immediate and long term lowering of plasma homocysteine in healthy men and women. J Nutr. 2003;133(12):4135-4138.',
      doiOrUrl: 'https://doi.org/10.1093/jn/133.12.4135',
      sampleSize: 76,
      populationMatch: 'general_healthy_adult',
      publicationDate: new Date('2003-12-01'),
      ...review,
      reviewNotes: 'Abstract only. Four groups of 19: placebo, 1.5, 3 and 6 g a day.',
    },
    {
      sourceId: S.zawieja2023,
      citation:
        'Zawieja E, et al. Betaine supplementation improves CrossFit performance and increases testosterone levels, but has no influence on Wingate power: randomized crossover trial. J Int Soc Sports Nutr. 2023;20(1):2231411.',
      doiOrUrl: 'https://doi.org/10.1080/15502783.2023.2231411',
      sampleSize: 43,
      populationMatch: 'general_healthy_adult',
      publicationDate: new Date('2023-07-06'),
      ...review,
      reviewNotes: 'Abstract only. Crossover, 2.5 and 5.0 g a day for three weeks. No difference between the two doses.',
    },
  ],
  doseRecords: [
    {
      doseRecordId: record(1), compoundId: C.nr, sourceId: S.conze2019,
      studiedDoseMinMg: 100, studiedDoseMaxMg: 1000, studiedDurationWeeks: 8,
      outcomeMeasured: 'Whole-blood NAD+ and its metabolites; safety',
      effectDirection: 'positive', effectSize: 'NAD+ +22%, +51% and +142% at 100, 300 and 1000 mg/day',
      ...extraction,
    },
    {
      doseRecordId: record(2), compoundId: C.resveratrol, sourceId: S.bo2016,
      studiedDoseMinMg: 40, studiedDoseMaxMg: 500, studiedDurationWeeks: 26,
      outcomeMeasured: 'C-reactive protein (primary), blood sugar, blood pressure and weight',
      effectDirection: 'null_no_effect', effectSize: 'No significant difference from placebo at either dose',
      ...extraction,
    },
    {
      doseRecordId: record(3), compoundId: C.tmg, sourceId: S.olthof2003,
      studiedDoseMinMg: 1500, studiedDoseMaxMg: 6000, studiedDurationWeeks: 6,
      outcomeMeasured: 'Fasting plasma homocysteine',
      effectDirection: 'positive', effectSize: '-12%, -15% and -20% at 1.5, 3 and 6 g/day versus placebo',
      ...extraction,
    },
    {
      doseRecordId: record(4), compoundId: C.tmg, sourceId: S.zawieja2023,
      studiedDoseMinMg: 2500, studiedDoseMaxMg: 5000, studiedDurationWeeks: 3,
      outcomeMeasured: 'CrossFit workout score; 30-second Wingate power',
      effectDirection: 'positive', effectSize: 'Workout score +8.7% with betaine; no change in Wingate power',
      ...extraction,
    },
  ],
  // Rationales are shown to visitors: proposed 2027-01-02, awaiting founder approval.
  parameters: [
    {
      compoundId: C.nr, goalTag: 'healthy_aging', addSourceIds: [S.conze2019],
      rationale:
        'Two human trials found that NR raises NAD+ in blood, at 100 to 1000 mg/day; a separate trial at 2000 mg/day found no change in insulin sensitivity. The trials measured different things and do not agree with each other, so the evidence is limited and outcome-dependent.',
    },
    {
      compoundId: C.resveratrol, goalTag: 'metabolic_health', addSourceIds: [S.bo2016],
      rationale:
        'Human trials conflict. A 30-day trial in 11 men at 150 mg/day reported metabolic changes; a trial at 75 mg/day, and a 6-month trial in 192 people with a health condition at 40 and 500 mg/day, found none. Oral bioavailability is low, and no dose-adequacy conclusion is drawn.',
    },
    { compoundId: C.tmg, goalTag: 'healthy_aging', addSourceIds: [S.olthof2003] },
    {
      compoundId: C.tmg, goalTag: 'training_and_recovery', addSourceIds: [S.zawieja2023],
      rationale: 'Two small human trials found gains in some performance measures and no change in others, at 2500 to 5000 mg/day.',
    },
  ],
  // Yin 2008 reports 36 people in study A and 48 in study B. 116 is the size of a different berberine
  // trial, Zhang Y 2008 (doi:10.1210/jc.2007-2404). It changes no tier, and no visitor sees the number.
  sampleSizes: [{ sourceId: SEED_SOURCE_IDS.yin2008, sampleSize: 84 }],
};

export const EVIDENCE_UPDATES: readonly EvidenceUpdate[] = [RANGE_ENDS];
