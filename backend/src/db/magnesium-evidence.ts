// =============================================================================
// MAGNESIUM EVIDENCE — prepared and SIGNED OFF by the founder 2027-01-01.
//
// The founder checked the three papers and approved the range, tier, direction and wording
// (CLAIMS_COMPLIANCE §9). Users see it once `npm run db:add-magnesium` has been run against the live database; the dose
// question (§4g) and the 350 mg note then appear by themselves. To change anything here after that,
// write a correction script: the load never overwrites a row.
//
// Two of the three papers were read in full. Every dose is ELEMENTAL magnesium unless a note says
// otherwise. Sleep is left out on purpose: two systematic reviews rate that evidence low to very low.
// =============================================================================
import type { sources, doseRecords, scoringParameters } from './schema.js';
import { reviewState, type EvidencePack } from './evidence-pack.js';
import { BATCH2_COMPOUND_IDS } from './seed-data.js';

/** The day the founder finished checking the papers. Null = not signed off. */
export const MAGNESIUM_SIGN_OFF: Date | null = new Date('2027-01-01');

const magnesium = BATCH2_COMPOUND_IDS.magnesium;
const S = {
  argeros2025: '50000000-0000-4000-8000-000000000019',
  mohammadi2026: '50000000-0000-4000-8000-000000000020',
  dickinson2006: '50000000-0000-4000-8000-000000000021',
} as const;
const review = reviewState(MAGNESIUM_SIGN_OFF);

const SOURCES: (typeof sources.$inferInsert)[] = [
  {
    sourceId: S.argeros2025,
    citation:
      'Argeros Z, et al. Magnesium Supplementation and Blood Pressure: A Systematic Review and Meta-Analysis of Randomized Controlled Trials. Hypertension. 2025;82(11):1844-1856.',
    doiOrUrl: 'https://doi.org/10.1161/HYPERTENSIONAHA.125.25129',
    studyType: 'meta_analysis',
    sampleSize: 2709,
    populationMatch: 'clinical_condition',
    journalTier: 'tier_1_high_impact',
    publicationDate: new Date('2025-09-26'),
    ...review,
    reviewNotes:
      'Read in full. Randomized trials only. 38 trials, 4-24 weeks, median 365 mg. "Most studies used a magnesium dose between 300 and 500 mg", which is the source of the range. No significant effect in people with normal blood pressure (8 trials) or with normal serum magnesium. No dose-response. Risk of bias: 9 low, 25 some concerns, 4 high.',
  },
  {
    sourceId: S.mohammadi2026,
    citation:
      'Mohammadi S, et al. Comprehensive Effects of Magnesium Supplementation on Cardiometabolic Risk Factors: A Systematic Review and Dose-Response Meta-Analysis. Nutrients. 2026;18(15):2435.',
    doiOrUrl: 'https://doi.org/10.3390/nu18152435',
    studyType: 'meta_analysis',
    sampleSize: 5226,
    populationMatch: 'clinical_condition',
    journalTier: 'tier_2_peer_reviewed',
    publicationDate: new Date('2026-07-25'),
    ...review,
    reviewNotes:
      'Results and discussion read in full. Randomized trials only. 78 trials, 3-52 weeks, 79.5% at 300 mg or more; evidence at 500 mg or more called limited. The authors call the outcomes "surrogate cardiometabolic biomarkers", the basis for Tier B. Certainty: HbA1c and HOMA-IR moderate, systolic pressure and fasting glucose low. Fasting glucose ROSE in the men-only subgroup. The 1782 mg maximum is not confirmed as elemental.',
  },
  {
    sourceId: S.dickinson2006,
    citation:
      'Dickinson HO, et al. Magnesium supplementation for the management of primary hypertension in adults. Cochrane Database Syst Rev. 2006;(3):CD004640.',
    doiOrUrl: 'https://doi.org/10.1002/14651858.CD004640.pub2',
    studyType: 'meta_analysis',
    sampleSize: 545,
    populationMatch: 'clinical_condition',
    journalTier: 'tier_1_high_impact',
    publicationDate: new Date('2006-07-19'),
    ...review,
    reviewNotes:
      'Abstract and plain-language summary only; the full text was not available. Randomized trials only. 12 trials, 8-26 weeks. Recorded as no effect, confirmed by the founder 2027-01-01: systolic pressure did not change significantly, and the authors call the evidence weak and "probably due to bias", although diastolic pressure fell by 2.2 mmHg.',
  },
];

const record = (n: number) => `d0000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const extraction = { deliveryFormat: null, extractionMethod: 'ai_extracted_pubmed', reviewDate: MAGNESIUM_SIGN_OFF };

const DOSE_RECORDS: (typeof doseRecords.$inferInsert)[] = [
  {
    doseRecordId: record(1), compoundId: magnesium, sourceId: S.argeros2025,
    studiedDoseMinMg: 82.3, studiedDoseMaxMg: 637, studiedDurationWeeks: 12,
    outcomeMeasured: 'Systolic and diastolic blood pressure',
    effectDirection: 'positive', effectSize: 'Systolic -2.81 mmHg (-4.32 to -1.29), diastolic -2.05 mmHg (-3.23 to -0.88)',
    ...extraction,
  },
  {
    doseRecordId: record(2), compoundId: magnesium, sourceId: S.mohammadi2026,
    studiedDoseMinMg: 20, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Blood sugar markers, blood pressure, blood lipids and body weight',
    effectDirection: 'positive', effectSize: 'HbA1c -0.15 points, HOMA-IR -0.48, fasting glucose -3.60 mg/dL, systolic -2.50 mmHg',
    ...extraction,
  },
  {
    doseRecordId: record(3), compoundId: magnesium, sourceId: S.dickinson2006,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Systolic and diastolic blood pressure',
    effectDirection: 'null_no_effect', effectSize: 'Systolic -1.3 mmHg (-4.0 to 1.5), diastolic -2.2 mmHg (-3.4 to -0.9)',
    ...extraction,
  },
];

// Range, tier, direction and rationale approved by the founder 2027-01-01 (§9). Do not reword.
const PARAMETERS: (typeof scoringParameters.$inferInsert)[] = [
  {
    scoringParameterId: 'e0000000-0000-4000-8000-000000000701',
    compoundId: magnesium,
    goalTag: 'metabolic_health',
    recommendedRangeLowMg: 300,
    recommendedRangeHighMg: 500,
    evidenceTier: 'B_moderate',
    contributingSourceIds: [S.argeros2025, S.mohammadi2026, S.dickinson2006],
    evidenceTierRationale:
      'Findings are mixed. Two meta-analyses of randomised trials found small average changes in blood pressure and blood sugar markers, while an older review judged the evidence weak. Most trials enrolled people with a health condition. These are markers rather than health outcomes, so the evidence is rated moderate.',
    bioavailabilityAdjustmentFactor: 1.0,
    lastReviewedDate: MAGNESIUM_SIGN_OFF,
    outcomeProximity: 'surrogate_biomarker',
    directionOfEvidence: 'mixed',
  },
];

export const MAGNESIUM: EvidencePack = {
  name: 'magnesium',
  compoundId: magnesium,
  signOff: MAGNESIUM_SIGN_OFF,
  sources: SOURCES,
  doseRecords: DOSE_RECORDS,
  parameters: PARAMETERS,
};
