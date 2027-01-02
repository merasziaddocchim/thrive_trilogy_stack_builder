// The report may not contradict the studies it cites.
//
// Found on the live app, 2027-01-02: NR 2000 mg was "100% above the range used in human research
// (300-1000 mg)", on a row that went on to cite a trial at 2000 mg a day, and half its price was waste.
// The same held for NMN, resveratrol, berberine, creatine and magnesium. These tests run every dose in
// every study record through the real pipeline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { studiedDoses } from './studied-doses.js';
import { EVIDENCE_PACKS } from './evidence-packs.js';
import { EVIDENCE_UPDATES } from './evidence-updates.js';
import { SEED_COMPOUNDS, SEED_DOSE_RECORDS, SEED_SCORING_PARAMETERS, SEED_SOURCES } from './seed-data.js';
import { noEffectText } from '../compliance/no-effect.js';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence } from '../api/services/assessment-service.js';

const PARAMETERS = [...SEED_SCORING_PARAMETERS, ...EVIDENCE_PACKS.flatMap((p) => p.parameters)].filter(
  (p) => !noEffectText(p.compoundId as string, p.directionOfEvidence ?? null), // vitamin D3 is never scored (§4h)
);
const UPDATES = EVIDENCE_UPDATES.filter((u) => u.signOff != null);
const RECORDS = [...SEED_DOSE_RECORDS, ...EVIDENCE_PACKS.flatMap((p) => p.doseRecords), ...UPDATES.flatMap((u) => u.doseRecords)];
const SOURCES = [...SEED_SOURCES, ...EVIDENCE_PACKS.flatMap((p) => p.sources), ...UPDATES.flatMap((u) => u.sources)];
const nameOf = (id: string) => SEED_COMPOUNDS.find((c) => c.compoundId === id)!.canonicalName as string;
const spanOf = (id: string) => studiedDoses(RECORDS.filter((r) => r.compoundId === id))!;

const provider = (p: (typeof PARAMETERS)[number]): EvidenceProvider => ({
  async resolve() {
    const ev: ResolvedEvidence = {
      canonicalName: nameOf(p.compoundId as string), goalTag: p.goalTag, directionOfEvidence: p.directionOfEvidence ?? null,
      rangeLowMg: p.recommendedRangeLowMg!, rangeHighMg: p.recommendedRangeHighMg!, studiedDoses: spanOf(p.compoundId as string),
      bioavailabilityAdjustmentFactor: 1, evidenceTier: p.evidenceTier, contributingSourceIds: p.contributingSourceIds as string[],
      tierRationale: '', lastReviewed: '', reviewerName: '', sourceShortName: '',
    };
    return new Map([[p.compoundId as string, ev]]);
  },
  async unreviewed() { return []; },
  async interactions() { return []; },
});
const report = async (p: (typeof PARAMETERS)[number], mg: number, copies = 1) =>
  (await assembleAssessment(
    { goalTag: p.goalTag, stackItems: Array.from({ length: copies }, () => ({ compoundId: p.compoundId as string, labelDoseMg: mg, deliveryFormat: null, pricePaid: 50, doseBasis: 'elemental' as const })) },
    provider(p),
  )).report;

test('the studied doses come from the study records', () => {
  const spans = Object.fromEntries([...new Set(PARAMETERS.map((p) => p.compoundId as string))].map((id) => [nameOf(id).split(' (')[0], Object.values(spanOf(id))]));
  assert.deepEqual(spans, {
    NMN: [100, 1200],
    NR: UPDATES.length ? [100, 2000] : [1000, 2000],
    Resveratrol: UPDATES.length ? [40, 500] : [75, 150],
    Berberine: [500, 1500],
    TMG: UPDATES.length ? [1500, 6000] : [2500, 6000],
    Creatine: [1000, 35000],
    Magnesium: [20, 637],
  });
});

test('every source behind a dose record has been reviewed by a person', () => {
  for (const r of RECORDS) assert.equal(SOURCES.find((s) => s.sourceId === r.sourceId)?.extractionStatus, 'human_reviewed');
});

test('no dose that a reviewed study used is counted as waste, and the row says so', async () => {
  let outsideOurRange = 0;
  for (const p of PARAMETERS) {
    const doses = RECORDS.filter((r) => r.compoundId === p.compoundId).flatMap((r) => [r.studiedDoseMinMg, r.studiedDoseMaxMg]);
    for (const mg of new Set(doses)) {
      if (mg == null) continue;
      const r = await report(p, mg);
      const label = `${nameOf(p.compoundId as string)} ${mg} mg for ${p.goalTag}`;
      assert.deepEqual(r.total_estimated_annual_waste, { low: 0, high: 0 }, label);
      const text = [...r.adjust.map((x) => x.reason), ...r.keep.map((x) => x.note)].join(' ');
      assert.doesNotMatch(text, /human research/, label);
      if (r.adjust.length > 0) {
        outsideOurRange++;
        assert.match(text, /Studies we reviewed have tested doses from [\d.]+ to [\d.]+ mg, so we don't count this as waste\./, label);
      }
    }
  }
  assert.ok(outsideOurRange >= 10, `only ${outsideOurRange} cases exercised the rule`);
});

test('ANTI-VACUITY: a dose no reviewed study used still counts as waste, without the sentence', async () => {
  for (const p of PARAMETERS) {
    const top = Math.max(spanOf(p.compoundId as string).highMg, p.recommendedRangeHighMg!);
    const r = await report(p, top * 2);
    assert.ok(r.total_estimated_annual_waste!.high > 0, nameOf(p.compoundId as string));
    assert.doesNotMatch(r.adjust[0].reason, /don't count this as waste/);
  }
});

test('the score itself did not move: it still compares with our range', async () => {
  const nmn = PARAMETERS.find((p) => nameOf(p.compoundId as string).startsWith('NMN') && p.goalTag === 'metabolic_health')!;
  assert.equal((await report(nmn, 1000)).composite_score, 50);
  assert.equal((await report(nmn, 400)).composite_score, 60);
});

test('a duplicate is still waste, so its row never says otherwise', async () => {
  const nmn = PARAMETERS.find((p) => nameOf(p.compoundId as string).startsWith('NMN') && p.goalTag === 'metabolic_health')!;
  const r = await report(nmn, 1300, 2); // one 1300 mg product is above every study; two leave one to spare
  assert.equal(r.stop.length, 1);
  assert.doesNotMatch(r.stop[0].reason, /don't count this as waste|have used doses around/);
  assert.equal(r.stop[0].est_monthly_waste, 50);
});

test('the withdrawn claim is gone from everything a visitor can read', () => {
  for (const file of [
    'backend/src/compliance/claim-templates.ts', 'backend/src/compliance/report-copy.ts',
    'frontend/src/lib/constants.ts', 'frontend/src/lib/fixtures.ts', 'frontend/src/lib/faq.ts', 'frontend/src/lib/legal-content.ts',
    'frontend/src/app/page.tsx', 'frontend/src/app/methodology/page.tsx', 'frontend/src/components/assessment/PreviewStep.tsx',
  ]) {
    const code = readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code.replace(/\s+/g, ' '), /range (?:actually )?used in human research|have used doses around/, file);
  }
});

test('no records, or records without figures, give no range at all', () => {
  assert.equal(studiedDoses([]), null);
  assert.equal(studiedDoses([{ studiedDoseMinMg: null, studiedDoseMaxMg: null }]), null);
  assert.deepEqual(studiedDoses([{ studiedDoseMinMg: 20, studiedDoseMaxMg: null }]), { lowMg: 20, highMg: 20 });
});
