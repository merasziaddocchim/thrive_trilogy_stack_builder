// =============================================================================
// CREATINE EVIDENCE — prepared 2027-01-01, LOCKED until the founder signs it off.
//
// Kept out of seed-data.ts on purpose. Everything there has been checked by the founder against
// the primary papers, and the site says only human-reviewed records feed the score
// (CLAIMS_COMPLIANCE §7). These have not been checked yet. While CREATINE_SIGN_OFF is null:
//   - db/seed.ts skips them,
//   - corrections/2027-01-01-add-creatine.ts refuses to run,
//   - creatine therefore stays "Not yet reviewed" (§4e) everywhere.
//
// TO SIGN OFF: the founder checks the six papers. The wording and range are already approved
// (CLAIMS_COMPLIANCE §9, 2027-01-01). Then set CREATINE_SIGN_OFF to that date, and nothing else, and run
// `npm run db:add-creatine` against the live database.
//
// Figures come from PubMed abstracts plus the parts of each paper named in its reviewNotes. A
// value the paper does not give, or that was not read, is null. Nothing is estimated.
// =============================================================================
import type { sources, doseRecords, scoringParameters } from './schema.js';
import { BATCH2_COMPOUND_IDS } from './seed-data.js';

/** The day the founder finished checking the papers. Null = not signed off. */
export const CREATINE_SIGN_OFF: Date | null = null;

export class NotSignedOffError extends Error {}

/** Throws unless the founder has signed the creatine evidence off. */
export function assertCreatineSignedOff(signOff: Date | null = CREATINE_SIGN_OFF): Date {
  if (signOff == null) {
    throw new NotSignedOffError(
      'The creatine evidence has not been signed off by the founder, so it cannot be loaded. ' +
        'See the header of db/creatine-evidence.ts.',
    );
  }
  return signOff;
}

const creatine = BATCH2_COMPOUND_IDS.creatine;

const S = {
  wang2026: '50000000-0000-4000-8000-000000000013',
  kazeminasab2025: '50000000-0000-4000-8000-000000000014',
  delpino2022: '50000000-0000-4000-8000-000000000015',
  chilibeck2017: '50000000-0000-4000-8000-000000000016',
  naddafha2026: '50000000-0000-4000-8000-000000000017',
  chilibeck2023: '50000000-0000-4000-8000-000000000018',
} as const;
export const CREATINE_SOURCE_IDS = S;

const review = {
  extractionStatus: CREATINE_SIGN_OFF ? ('human_reviewed' as const) : ('ai_extracted' as const),
  reviewDate: CREATINE_SIGN_OFF,
};

// ---- SOURCES ----------------------------------------------------------------
// All five pooled analyses included randomized trials only, which §4a Step 1 needs for a Tier A
// ceiling and the schema has no field for. Each reviewNotes says where that was confirmed.
export const CREATINE_SOURCES: (typeof sources.$inferInsert)[] = [
  {
    sourceId: S.wang2026,
    citation:
      'Wang H, et al. Resistance training combined with creatine supplementation: a three-level meta-analysis of multidimensional outcomes from strength enhancement to body composition remodeling. J Int Soc Sports Nutr. 2026;23(sup1):2718316.',
    doiOrUrl: 'https://doi.org/10.1080/15502783.2026.2718316',
    studyType: 'meta_analysis',
    sampleSize: 1489,
    populationMatch: 'general_healthy_adult',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2026-09-21'),
    ...review,
    reviewNotes:
      'Randomized trials only (methods, 2.4). 63 trials, 4-12 weeks, every one with resistance training. Per-trial doses are in an appendix that was not read. Prediction interval for upper-body strength crosses zero (-0.13 to 1.20).',
  },
  {
    sourceId: S.kazeminasab2025,
    citation:
      'Kazeminasab F, et al. The Effects of Creatine Supplementation on Upper- and Lower-Body Strength and Power: A Systematic Review and Meta-Analysis. Nutrients. 2025;17(17):2748.',
    doiOrUrl: 'https://doi.org/10.3390/nu17172748',
    studyType: 'meta_analysis',
    sampleSize: 1937,
    populationMatch: 'general_healthy_adult',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2025-08-25'),
    ...review,
    reviewNotes:
      'Randomized trials only (methods). 69 trials: 42 with resistance training, 4 with other exercise, 23 with none. The abstract calls the +1.43 kg bench press result "creatine plus resistance training", but it pools all of them; with training it is +2.16 kg. Egger test significant for bench press (p = 0.0003).',
  },
  {
    sourceId: S.delpino2022,
    citation:
      'Delpino FM, et al. Influence of age, sex, and type of exercise on the efficacy of creatine supplementation on lean body mass: A systematic review and meta-analysis of randomized clinical trials. Nutrition. 2022;103-104:111791.',
    doiOrUrl: 'https://doi.org/10.1016/j.nut.2022.111791',
    studyType: 'meta_analysis',
    sampleSize: 1192,
    populationMatch: 'general_healthy_adult',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2022-07-08'),
    ...review,
    reviewNotes:
      'Randomized trials only (abstract). Abstract only was read. Listed because the sentence about creatine without exercise rests on it.',
  },
  {
    sourceId: S.chilibeck2017,
    citation:
      'Chilibeck PD, et al. Effect of creatine supplementation during resistance training on lean tissue mass and muscular strength in older adults: a meta-analysis. Open Access J Sports Med. 2017;8:213-226.',
    doiOrUrl: 'https://doi.org/10.2147/OAJSM.S123529',
    studyType: 'meta_analysis',
    sampleSize: 721,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2017-11-02'),
    ...review,
    reviewNotes:
      'Randomized trials only (abstract). 22 trials, mean ages 57-70, every one with resistance training. 15 enrolled healthy older adults; 7 enrolled frail people or people with a disease.',
  },
  {
    sourceId: S.naddafha2026,
    citation:
      'Naddafha S, et al. Creatine monohydrate for lean mass, strength, and bone density in postmenopausal women: a systematic review and meta-analysis. J Int Soc Sports Nutr. 2026;23(1):2668435.',
    doiOrUrl: 'https://doi.org/10.1080/15502783.2026.2668435',
    studyType: 'meta_analysis',
    sampleSize: 608,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2026-05-16'),
    ...review,
    reviewNotes:
      'Randomized trials only (abstract). 7 trials, 12-104 weeks. Not registered in advance. INCLUDES Chilibeck 2023, so the two are not independent. Authors rate lean mass certainty as moderate.',
  },
  {
    sourceId: S.chilibeck2023,
    citation:
      'Chilibeck PD, et al. A 2-yr Randomized Controlled Trial on Creatine Supplementation during Exercise for Postmenopausal Bone Health. Med Sci Sports Exerc. 2023;55(10):1750-1760.',
    doiOrUrl: 'https://doi.org/10.1249/MSS.0000000000003202',
    studyType: 'RCT',
    sampleSize: 237,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2023-05-05'),
    ...review,
    reviewNotes:
      'Dosed by body weight: 0.14 g/kg/day, about 10.3 g at the creatine group mean of 73.3 kg. The top of the range, 10 g, comes from this trial.',
  },
];

// ---- DOSE RECORDS -----------------------------------------------------------
// Ids are fixed so that loading twice inserts nothing the second time.
const record = (n: number) => `d0000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const extraction = { deliveryFormat: null, extractionMethod: 'ai_extracted_pubmed', reviewDate: CREATINE_SIGN_OFF };

export const CREATINE_DOSE_RECORDS: (typeof doseRecords.$inferInsert)[] = [
  {
    doseRecordId: record(1), compoundId: creatine, sourceId: S.wang2026,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Upper- and lower-body strength, and lean mass, versus resistance training alone',
    effectDirection: 'positive', effectSize: 'Upper body g 0.54, lower body g 0.55, lean mass g 0.30',
    ...extraction,
  },
  {
    doseRecordId: record(2), compoundId: creatine, sourceId: S.kazeminasab2025,
    studiedDoseMinMg: 1250, studiedDoseMaxMg: 35000, studiedDurationWeeks: null,
    outcomeMeasured: 'Bench/chest press, leg press, squat and handgrip strength; vertical jump and peak power',
    effectDirection: 'positive',
    effectSize: 'With training: bench +2.16 kg, leg press +7.56 kg, squat +5.23 kg. Without: bench and leg press no gain',
    ...extraction,
  },
  {
    doseRecordId: record(3), compoundId: creatine, sourceId: S.delpino2022,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Lean body mass',
    effectDirection: 'positive',
    effectSize: '+0.68 kg overall, +1.10 kg with resistance training, +0.03 kg (-0.65 to 0.70) without exercise',
    ...extraction,
  },
  {
    doseRecordId: record(4), compoundId: creatine, sourceId: S.chilibeck2017,
    studiedDoseMinMg: 3000, studiedDoseMaxMg: 5000, studiedDurationWeeks: null,
    outcomeMeasured: 'Lean tissue mass, chest press and leg press strength in older adults who were training',
    effectDirection: 'positive', effectSize: 'Lean mass +1.37 kg, chest press SMD 0.35, leg press SMD 0.24',
    ...extraction,
  },
  {
    doseRecordId: record(5), compoundId: creatine, sourceId: S.naddafha2026,
    studiedDoseMinMg: 1000, studiedDoseMaxMg: 5000, studiedDurationWeeks: null,
    outcomeMeasured: 'Lean mass, leg press strength and bone density in postmenopausal women',
    effectDirection: 'positive', effectSize: 'Lean mass +0.37 kg, leg press +7.5 kg, bone density unchanged',
    ...extraction,
  },
  {
    doseRecordId: record(6), compoundId: creatine, sourceId: S.chilibeck2023,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: 104,
    outcomeMeasured: 'Bone density (primary), bench press and squat strength, and 80 m walking time',
    effectDirection: 'null_no_effect',
    effectSize: 'No effect on bone density, bench press or squat. 80 m walk faster (48.6 to 47.1 s vs 48.3 to 48.2 s)',
    ...extraction,
  },
];

// ---- SCORING PARAMETERS ----------------------------------------------------
// Range, tier and both rationales approved by the founder 2027-01-01 (§9). Do not reword.
//
// The top was first set at 8 g, then corrected to 10 g the same day: Chilibeck 2023 averaged about
// 10.3 g a day for two years, so "above the range used in human research" was not true at 10 g.
const parameter = (n: number) => `e0000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;
const shared = {
  compoundId: creatine,
  recommendedRangeLowMg: 3000,
  recommendedRangeHighMg: 10000,
  evidenceTier: 'B_moderate' as const,
  bioavailabilityAdjustmentFactor: 1.0,
  lastReviewedDate: CREATINE_SIGN_OFF,
  outcomeProximity: 'performance_or_self_report' as const,
};

export const CREATINE_SCORING_PARAMETERS: (typeof scoringParameters.$inferInsert)[] = [
  {
    ...shared,
    scoringParameterId: parameter(1),
    goalTag: 'training_and_recovery',
    contributingSourceIds: [S.wang2026, S.kazeminasab2025, S.delpino2022],
    evidenceTierRationale:
      'Three meta-analyses of randomised trials found greater gains with creatine in most strength measures and in lean mass. These are performance and body-composition measures, so the evidence is rated moderate. The range leaves out short loading phases of about 20 g/day.',
    directionOfEvidence: 'positive',
  },
  {
    ...shared,
    scoringParameterId: parameter(2),
    goalTag: 'healthy_aging',
    contributingSourceIds: [S.chilibeck2017, S.naddafha2026, S.delpino2022, S.chilibeck2023],
    evidenceTierRationale:
      'Findings are mixed. Meta-analyses of randomised trials in older adults found small gains in strength and lean mass with creatine, while a 2-year trial in 237 postmenopausal women found no gain in strength or bone density. These are performance and body-composition measures, so the evidence is rated moderate.',
    directionOfEvidence: 'mixed',
  },
];
