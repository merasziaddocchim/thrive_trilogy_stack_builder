// Vitamin D3, through the real report builder. What matters most is what this result must NOT do:
// tell someone to stop, call the money wasted, or sit beside a tier that reads as praise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type StoredStackItem } from '../api/services/assessment-service.js';
import { toMg } from '../api/routes/assessment.js';
import { renderReportEmail } from '../api/services/report-email.js';
import { mgToIu } from '../shared/iu.js';
import { noEffectText } from './no-effect.js';
import * as copy from './claim-templates.js';
import { BATCH2_COMPOUND_IDS, SEED_COMPOUND_IDS, SEED_SCORING_PARAMETERS } from '../db/seed-data.js';
import { EVIDENCE_PACKS } from '../db/evidence-packs.js';
import { VITAMIN_D3 } from '../db/vitamin-d3-evidence.js';

const D3 = BATCH2_COMPOUND_IDS.vitaminD3;
const BERBERINE = SEED_COMPOUND_IDS.berberine;
const [param] = VITAMIN_D3.parameters;

const base = { bioavailabilityAdjustmentFactor: 1, lastReviewed: '2027-01-01', reviewerName: 'Ziad Meras', sourceShortName: 'src' };
const KNOWN = new Map<string, ResolvedEvidence>([
  [D3, {
    ...base, canonicalName: 'Vitamin D3', goalTag: param.goalTag, directionOfEvidence: param.directionOfEvidence ?? null,
    rangeLowMg: null, rangeHighMg: null, evidenceTier: param.evidenceTier, contributingSourceIds: param.contributingSourceIds,
    tierRationale: param.evidenceTierRationale!,
  }],
  [BERBERINE, {
    ...base, canonicalName: 'Berberine', goalTag: 'metabolic_health', directionOfEvidence: 'positive',
    rangeLowMg: 900, rangeHighMg: 1500, evidenceTier: 'A_strong', contributingSourceIds: ['s'], tierRationale: 'r',
  }],
]);
const provider = (only = KNOWN): EvidenceProvider => ({
  async resolve(ids) { return new Map(ids.filter((i) => only.has(i)).map((i) => [i, only.get(i)!])); },
  async unreviewed() { return []; },
  async interactions() { return []; },
});
const iu = (n: number | null, pricePaid: number | null = 10): StoredStackItem =>
  ({ compoundId: D3, labelDoseMg: n == null ? null : toMg({ amount: n, unit: 'IU' }, D3), deliveryFormat: null, pricePaid });
const berberine: StoredStackItem = { compoundId: BERBERINE, labelDoseMg: 1000, deliveryFormat: null, pricePaid: 20 };
const run = (stackItems: StoredStackItem[], goalTag = 'metabolic_health') => assembleAssessment({ goalTag, stackItems }, provider());

test('it is never in an action section, the score or the waste figure', async () => {
  const without = (await run([berberine])).report;
  const { report } = await run([berberine, iu(2000, 50)]);
  for (const s of ['stop', 'adjust', 'keep'] as const) assert.ok(!report[s].some((r) => r.compound === 'Vitamin D3'), s);
  assert.equal(report.composite_score, without.composite_score);
  assert.deepEqual(report.total_estimated_annual_waste, without.total_estimated_annual_waste);
  assert.match(report.coverage_note!, /cover 1 of the 2/);
  assert.equal(report.no_effect.items.length, 1);
  assert.equal(report.no_effect.items[0].monthly_cost, 50);
});

test('the finding never appears without who it does not apply to: report, email and Preview', async () => {
  const { report, preview } = await run([berberine, iu(2000)]);
  const [item] = report.no_effect.items;
  const { text } = renderReportEmail(report, 'https://x.test');
  for (const s of [item.finding, item.context, report.no_effect.description]) assert.ok(s && text.includes(s), s);
  assert.match(item.context, /don't stop without asking/);
  assert.match(item.context, /deficiency/);
  const shown = preview.recognized_compounds.find((c) => c.compound_id === D3)!;
  assert.equal(shown.evidence_tier, 'A');
  assert.equal(shown.finding_note, copy.NO_EFFECT_PREVIEW, 'Tier A alone would read as praise');
  assert.equal(shown.outcome_mismatch_note, null);
  assert.equal(preview.recognized_compounds.find((c) => c.compound_id === BERBERINE)!.finding_note, null);
});

test('alone in the stack: no score, a true reason, and no request for a dose', async () => {
  const { report, preview } = await run([iu(2000)]);
  assert.equal(report.composite_score, null);
  assert.equal(report.total_estimated_annual_waste, null);
  assert.equal(report.not_scored_note, copy.NO_EFFECT_NOT_SCORED);
  assert.equal(preview.blocked_by, 'review', 'adding a dose would unlock nothing');
  // With a compound that only lacks a dose, a dose WOULD unlock a score.
  assert.equal((await run([iu(2000), { ...berberine, labelDoseMg: null }])).preview.blocked_by, 'dose');
});

test('two products make one entry with their total cost, and a missing price or dose is not a zero', async () => {
  const entry = async (...items: StoredStackItem[]) => (await run(items)).report.no_effect.items;
  const limits = async (...items: StoredStackItem[]) => (await run(items)).report.safety_notes?.items ?? [];
  const both = await entry(iu(2000, 10), iu(3000, 15));
  assert.equal(both.length, 1);
  assert.equal(both[0].monthly_cost, 25);
  assert.match((await limits(iu(2000, 10), iu(3000, 15)))[0].text, /^Your supplements add up to 5000 IU of vitamin D\. That is above 4000 IU/);
  assert.equal((await entry(iu(2000, 10), iu(1000, null)))[0].monthly_cost, null);
  assert.match((await limits(iu(5000), iu(null)))[0].text, /at least 5000 IU/);
  assert.equal((await entry(iu(null))).length, 1, 'listed even without a dose');
  assert.deepEqual(await limits(iu(null)), []);
});

test('the US limit: silent at 4000 IU, stated above it, with its source', async () => {
  const note = async (n: number) => (await run([iu(n)])).report.safety_notes?.items[0] ?? null;
  assert.equal(await note(4000), null);
  assert.match((await note(4001))!.text, /4001 IU/);
  assert.match((await note(10000))!.source!.url!, /^https:\/\/ods\.od\.nih\.gov\/factsheets\/VitaminD-/);
});

test('IU converts for vitamin D only, and reads back as it was entered', () => {
  assert.equal(toMg({ amount: 4000, unit: 'IU' }, D3), 0.1);
  assert.equal(toMg({ amount: 50, unit: 'mcg' }, D3), 0.05);
  for (const n of [400, 600, 800, 1000, 2000, 5000, 50000]) assert.equal(mgToIu(D3, toMg({ amount: n, unit: 'iu' }, D3)!), n);
  for (const id of [BERBERINE, BATCH2_COMPOUND_IDS.vitaminK2, null, undefined]) assert.equal(toMg({ amount: 1000, unit: 'IU' }, id), null);
});

test('no "no effect" or harmful evidence exists without a decision about how to say it', () => {
  // Without an entry in no-effect.ts a null result goes to Stop, where the row still talks about the
  // dose and the score still counts it as well spent. That has never been designed. See STATUS §9.
  for (const p of [...SEED_SCORING_PARAMETERS, ...EVIDENCE_PACKS.flatMap((p) => p.parameters)]) {
    if (p.directionOfEvidence === 'positive' || p.directionOfEvidence === 'mixed') {
      assert.equal(noEffectText(p.compoundId, p.directionOfEvidence), null);
    } else {
      assert.ok(noEffectText(p.compoundId, p.directionOfEvidence ?? null), `${p.compoundId}|${p.goalTag}`);
    }
  }
});

test('every sentence is word for word the one in CLAIMS_COMPLIANCE §4h', () => {
  const rules = readFileSync(new URL('../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  const d = copy.vitaminDNoEffect();
  for (const text of [
    copy.NO_EFFECT_HEADING, copy.NO_EFFECT_DESCRIPTION, copy.NO_EFFECT_NOT_SCORED, copy.NO_EFFECT_PREVIEW,
    d.finding, d.context, d.reference.label,
    copy.vitaminDLimitNote({ totalIu: 5000, limitIu: 4000, atLeast: false }),
  ]) assert.ok(rules.includes(text), `not in §4h: ${text}`);
});
