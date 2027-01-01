// =============================================================================
// VITAMIN D3 EVIDENCE — prepared and SIGNED OFF by the founder 2027-01-01.
//
// The founder checked the three papers, again after Zhang 2019's figures were corrected here, and
// approved the rule, tier, direction and all wording (CLAIMS_COMPLIANCE §4h). It goes live with the
// deploy that carries the sign-off (load-evidence.ts). To change anything here after that, write a
// correction script: the load never overwrites a row.
//
// This entry says NO EFFECT, so vitamin D3 is not scored: it goes to "No added benefit found" (§4h).
// No dose range is stored. None would be used, and the largest review groups every dose under 1,000 IU
// together, so a lower end cannot be sourced. All three papers were read in full, without their
// supplementary files.
// =============================================================================
import type { sources, doseRecords, scoringParameters } from './schema.js';
import { reviewState, type EvidencePack } from './evidence-pack.js';
import { BATCH2_COMPOUND_IDS } from './seed-data.js';

/** The day the founder finished checking the papers. Null = not signed off. */
export const VITAMIN_D3_SIGN_OFF: Date | null = new Date('2027-01-01');

const vitaminD3 = BATCH2_COMPOUND_IDS.vitaminD3;
const S = {
  masse2026: '50000000-0000-4000-8000-000000000022',
  zhang2019: '50000000-0000-4000-8000-000000000023',
  manson2019: '50000000-0000-4000-8000-000000000024',
} as const;
const review = reviewState(VITAMIN_D3_SIGN_OFF);

const SOURCES: (typeof sources.$inferInsert)[] = [
  {
    sourceId: S.masse2026,
    citation:
      'Massé O, et al. Calcium, vitamin D, or combined supplementation to prevent fractures and falls: systematic review and meta-analysis. BMJ. 2026;393:e088050.',
    doiOrUrl: 'https://doi.org/10.1136/bmj-2025-088050',
    studyType: 'meta_analysis',
    sampleSize: 92045,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_1_high_impact',
    publicationDate: new Date('2026-05-20'),
    ...review,
    reviewNotes:
      'Randomized trials only. Vitamin D alone, any fracture: 36 trials, RR 1.00 (0.95 to 1.06), high certainty. Sample size is that comparison; the abstract gives 92,045 people and the results section 92,415. Hip fracture RR 1.13 (1.00 to 1.27), leaning toward more, not fewer. Only 2 of 69 trials had a mean starting level under 25 nmol/L. Almost all trials let people take their own supplements, which may hide an effect.',
  },
  {
    sourceId: S.zhang2019,
    citation:
      'Zhang Y, et al. Association between vitamin D supplementation and mortality: systematic review and meta-analysis. BMJ. 2019;366:l4673.',
    doiOrUrl: 'https://doi.org/10.1136/bmj.l4673',
    studyType: 'meta_analysis',
    sampleSize: 74655,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_1_high_impact',
    publicationDate: new Date('2019-08-12'),
    ...review,
    reviewNotes:
      'Randomized trials only. CORRECTED in 2020 (BMJ 370:m2329): the full text now says 50 trials and 74,655 people, while the PubMed abstract still says 52 and 75,454. Deaths from any cause RR 0.98 (0.95 to 1.02). D3 alone 0.95 (0.91 to 1.00, P = 0.07); the authors call the study "not a positive study, but ... also not an unambiguously negative study". Cancer deaths, a secondary result, fell: 0.85 (0.74 to 0.97).',
  },
  {
    sourceId: S.manson2019,
    citation: 'Manson JE, et al. Vitamin D Supplements and Prevention of Cancer and Cardiovascular Disease. N Engl J Med. 2019;380(1):33-44.',
    doiOrUrl: 'https://doi.org/10.1056/NEJMoa1809944',
    studyType: 'RCT',
    sampleSize: 25871,
    populationMatch: 'older_adult_55plus',
    journalTier: 'tier_1_high_impact',
    publicationDate: new Date('2019-01-03'),
    ...review,
    reviewNotes:
      'The VITAL trial. 2000 IU of D3 a day, median 5.3 years, men 50+ and women 55+. Neither primary outcome changed: HR 0.96 (0.88 to 1.06) and 0.97 (0.85 to 1.12). Deaths from any cause 0.99 (0.87 to 1.12). Everyone agreed to keep their own vitamin D to 800 IU a day. Of 15,787 people with a blood test, 12.7% were under 20 ng/mL.',
  },
];

const record = (n: number) => `d0000000-0000-4000-8000-0000000006${String(n).padStart(2, '0')}`;
const extraction = { deliveryFormat: null, extractionMethod: 'ai_extracted_pubmed', reviewDate: VITAMIN_D3_SIGN_OFF };

const DOSE_RECORDS: (typeof doseRecords.$inferInsert)[] = [
  {
    doseRecordId: record(1), compoundId: vitaminD3, sourceId: S.masse2026,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Any fracture, hip fracture and falls',
    effectDirection: 'null_no_effect', effectSize: 'Any fracture RR 1.00 (0.95 to 1.06); falling RR 1.01 (0.98 to 1.04)',
    ...extraction,
  },
  {
    doseRecordId: record(2), compoundId: vitaminD3, sourceId: S.zhang2019,
    studiedDoseMinMg: null, studiedDoseMaxMg: null, studiedDurationWeeks: null,
    outcomeMeasured: 'Deaths from any cause',
    effectDirection: 'null_no_effect', effectSize: 'RR 0.98 (0.95 to 1.02); D3 trials alone 0.95 (0.91 to 1.00)',
    ...extraction,
  },
  {
    doseRecordId: record(3), compoundId: vitaminD3, sourceId: S.manson2019,
    studiedDoseMinMg: 0.05, studiedDoseMaxMg: 0.05, studiedDurationWeeks: 276,
    outcomeMeasured: 'New invasive cancers and major cardiovascular events (primary); deaths from any cause',
    effectDirection: 'null_no_effect', effectSize: 'HR 0.96 (0.88 to 1.06) and 0.97 (0.85 to 1.12); deaths 0.99 (0.87 to 1.12)',
    ...extraction,
  },
];

// Tier, direction and rationale approved by the founder 2027-01-01 (§4h). Do not reword.
const PARAMETERS: (typeof scoringParameters.$inferInsert)[] = [
  {
    scoringParameterId: 'e0000000-0000-4000-8000-000000000601',
    compoundId: vitaminD3,
    goalTag: 'healthy_aging',
    recommendedRangeLowMg: null,
    recommendedRangeHighMg: null,
    evidenceTier: 'A_strong',
    contributingSourceIds: [S.masse2026, S.zhang2019, S.manson2019],
    evidenceTierRationale:
      'Two meta-analyses of randomised trials and one trial of 25,871 people found no significant effect on their main outcomes, including fractures and deaths from any cause. These are health outcomes rather than markers, so nothing was taken off the rating. A high tier means the result is well supported, and here the result is no effect.',
    bioavailabilityAdjustmentFactor: 1.0,
    lastReviewedDate: VITAMIN_D3_SIGN_OFF,
    outcomeProximity: 'clinical_outcome',
    directionOfEvidence: 'null_no_effect',
  },
];

export const VITAMIN_D3: EvidencePack = {
  name: 'vitamin-d3',
  compoundId: vitaminD3,
  signOff: VITAMIN_D3_SIGN_OFF,
  sources: SOURCES,
  doseRecords: DOSE_RECORDS,
  parameters: PARAMETERS,
};
