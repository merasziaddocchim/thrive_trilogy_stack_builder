// Magnesium: a dose is compared with studies only once the user says it counts the magnesium itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type StoredStackItem } from '../api/services/assessment-service.js';
import { assessmentSchema, toStoredIntake } from '../api/routes/assessment.js';
import { renderReportEmail } from '../api/services/report-email.js';
import { elementalDose } from './elemental-dose.js';
import { limitNote } from './supplement-limits.js';
import { elementalDoseUnknownNote, supplementLimitNote } from './claim-templates.js';
import { BATCH2_COMPOUND_IDS, SEED_COMPOUND_IDS, SEED_SCORING_PARAMETERS } from '../db/seed-data.js';

const MG = BATCH2_COMPOUND_IDS.magnesium;
const BERBERINE = SEED_COMPOUND_IDS.berberine;

// Stand-in evidence. Magnesium has none yet, and its real range is not approved.
const evidence = (canonicalName: string, low: number, high: number): ResolvedEvidence => ({
  canonicalName, goalTag: 'metabolic_health', directionOfEvidence: 'positive', rangeLowMg: low, rangeHighMg: high,
  bioavailabilityAdjustmentFactor: 1, evidenceTier: 'B_moderate', contributingSourceIds: ['s'], tierRationale: 'r',
  lastReviewed: '2027-01-01', reviewerName: 'Ziad Meras', sourceShortName: 'src',
});
const provider = (reviewed = true): EvidenceProvider => ({
  async resolve(ids) {
    const known = new Map([[BERBERINE, evidence('Berberine', 900, 1500)]]);
    if (reviewed) known.set(MG, evidence('Magnesium', 300, 450));
    return new Map(ids.filter((i) => known.has(i)).map((i) => [i, known.get(i)!]));
  },
  async unreviewed(ids) { return reviewed ? [] : ids.filter((i) => i === MG).map((compoundId) => ({ compoundId, canonicalName: 'Magnesium' })); },
  async interactions() { return []; },
});
const mg = (labelDoseMg: number | null, doseBasis?: StoredStackItem['doseBasis']): StoredStackItem =>
  ({ compoundId: MG, labelDoseMg, deliveryFormat: null, pricePaid: 15, doseBasis });
const berberine: StoredStackItem = { compoundId: BERBERINE, labelDoseMg: 1000, deliveryFormat: null, pricePaid: 20 };
const run = (items: StoredStackItem[], reviewed = true) =>
  assembleAssessment({ goalTag: 'metabolic_health', stackItems: items }, provider(reviewed));

test('a confirmed dose is scored like any other', async () => {
  const { report, preview } = await run([mg(320, 'elemental')]);
  assert.equal(report.keep[0].compound, 'Magnesium');
  assert.equal(report.dose_notice, null);
  assert.equal(preview.dose_comparisons[0].limit_note, null);
});

test('any other answer, or none, leaves it out and says why on every surface', async () => {
  for (const basis of ['compound', 'unsure', null, undefined] as const) {
    const { report, preview } = await run([mg(1000, basis), berberine]);
    assert.deepEqual([...report.stop, ...report.adjust, ...report.keep].map((r) => r.compound), ['Berberine'], `basis ${basis}`);
    assert.equal(report.dose_notice?.heading, 'We left magnesium out of your score');
    assert.deepEqual(preview.dose_notice, report.dose_notice);
    assert.ok(renderReportEmail(report, 'https://x.test').text.includes(report.dose_notice!.body));
    assert.match(report.coverage_note!, /cover 1 of the 2/);
  }
  // Alone in the stack: no score at all, and still a reason.
  const alone = (await run([mg(1000, 'unsure')])).report;
  assert.equal(alone.composite_score, null);
  assert.ok(alone.dose_notice);
  assert.ok(renderReportEmail(alone, 'https://x.test').text.includes(alone.dose_notice!.body));
});

test('a missing dose is not an unclear one, and other compounds are never asked', async () => {
  assert.equal((await run([mg(null), berberine])).report.dose_notice, null);
  assert.equal((await run([berberine])).report.dose_notice, null);
  for (const id of [...Object.values(SEED_COMPOUND_IDS), BATCH2_COMPOUND_IDS.creatine]) assert.equal(elementalDose(id), null);
});

test('while magnesium has no evidence, nothing about this is visible', async () => {
  const { report, preview } = await run([mg(1000), berberine], false);
  assert.equal(report.dose_notice, null);
  assert.equal(preview.dose_notice, null);
  assert.deepEqual(report.not_yet_reviewed.compounds.map((c) => c.compound), ['Magnesium']);
  assert.equal(SEED_SCORING_PARAMETERS.some((p) => p.compoundId === MG), false);
});

test('the US limit: silent at 350 mg, stated above it, added up across products', async () => {
  const noteFor = async (...items: StoredStackItem[]) => {
    const { report } = await run(items);
    return [...report.stop, ...report.adjust, ...report.keep].map((r) => r.limit_note?.text).filter(Boolean);
  };
  assert.deepEqual(await noteFor(mg(350, 'elemental')), []);
  const [one] = await noteFor(mg(400, 'elemental'));
  assert.match(one!, /^Your supplements add up to 400 mg of magnesium\. That is above 350 mg/);
  // Two products under the limit, over it together. Said once, not on both rows.
  const two = await noteFor(mg(200, 'elemental'), mg(200, 'elemental'));
  assert.equal(two.length, 1);
  assert.match(two[0]!, /add up to 400 mg/);
  // One product could not be counted, so the total is only a minimum.
  const partly = await run([mg(400, 'elemental'), mg(500, 'unsure')]);
  assert.match(partly.report.keep[0].limit_note!.text, /at least 400 mg/);
  assert.equal(partly.report.dose_notice!.heading, 'We left some of your magnesium out of your score');
  assert.equal(limitNote(BERBERINE, 99999, false), null);
});

test('the limit note moves no score and links its source', async () => {
  const { report } = await run([mg(400, 'elemental')]);
  assert.equal(report.composite_score, (await run([mg(340, 'elemental')])).report.composite_score);
  assert.match(report.keep[0].limit_note!.source.url!, /^https:\/\/ods\.od\.nih\.gov\//);
  assert.ok(renderReportEmail(report, 'https://x.test').text.includes(report.keep[0].limit_note!.text));
});

test('the answer survives the trip, and an old or unknown value never counts as a yes', () => {
  const stored = (dose_basis?: unknown) => {
    const p = assessmentSchema.safeParse({ stack_items: [{ compound_id: MG, dose: { amount: 400, unit: 'mg' }, dose_basis }] });
    return p.success ? toStoredIntake(p.data).stackItems[0].doseBasis : 'rejected';
  };
  assert.deepEqual(['elemental', 'unsure', null, undefined, 'yes'].map(stored), ['elemental', 'unsure', null, null, 'rejected']);
});

test('every sentence, on screen and in the report, is word for word the one in CLAIMS_COMPLIANCE §4g', () => {
  const rules = readFileSync(new URL('../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  const screen = readFileSync(new URL('../../../frontend/src/lib/constants.ts', import.meta.url), 'utf8');
  const block = screen.slice(screen.indexOf('export const ELEMENTAL_HELP'), screen.indexOf('/** Confirm screen: a corrected name'));
  const onScreen = [...block.matchAll(/'([^'\n]{8,})'/g)].map((m) => m[1]);
  assert.equal(onScreen.length, 7, 'help, three answers, amount label, skip line, reminder');
  const notice = elementalDoseUnknownNote({ mineral: 'magnesium', partly: false });
  const limit = supplementLimitNote({ mineral: 'magnesium', totalMg: 400, limitMg: 350, atLeast: false });
  for (const text of [...onScreen, 'Is 400 mg the magnesium itself?', 'We’ll use 340 mg of magnesium.', notice.heading, notice.body, limit]) {
    assert.ok(rules.includes(text), `not in §4g: ${text}`);
  }
});
