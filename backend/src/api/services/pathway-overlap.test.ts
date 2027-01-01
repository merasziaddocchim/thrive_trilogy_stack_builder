// NMN + NR, through the real assembly path. What matters most is what this finding must NOT do:
// change the score, count as waste, or say more than the reviewed evidence supports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type StoredIntake } from './assessment-service.js';
import type { EvidenceInteraction } from './pathway-overlap.js';
import { renderReportEmail } from './report-email.js';
import { shortCitation } from './repository.js';
import {
  SEED_COMPOUND_IDS as C,
  SEED_DOSE_RECORDS,
  SEED_INTERACTION_RECORDS,
  SEED_SOURCES,
} from '../../db/seed-data.js';

// The name exactly as the database path produces it, which is without the last full stop. Typing it
// by hand here hid that the report said "(Covarrubias AJ, et al)".
const SOURCE = shortCitation(SEED_SOURCES.find((s) => s.citation.startsWith('Covarrubias'))!.citation);
const WITH_COST =
  "Your body uses both NMN and NR to make NAD+, through the same pathway (Covarrubias AJ, et al.). Together they cost you about $85 a month. Our reviewed research includes no study of the two taken together, so we can't say whether taking both does more than taking one.";
const WITHOUT_COST = WITH_COST.replace(' Together they cost you about $85 a month.', '');

const record: EvidenceInteraction = {
  compoundIdA: C.nmn, compoundIdB: C.nr, severity: 'informational',
  interactionType: 'redundant_pathway', sourceShortName: SOURCE, sourceIds: ['covarrubias'],
};
const evidence = (canonicalName: string): ResolvedEvidence => ({
  canonicalName, goalTag: 'healthy_aging', rangeLowMg: 250, rangeHighMg: 1000,
  bioavailabilityAdjustmentFactor: 1, evidenceTier: 'C_limited', directionOfEvidence: 'positive',
  contributingSourceIds: ['s'], tierRationale: 'r', lastReviewed: '2026-07-20',
  reviewerName: 'Ziad Meras', sourceShortName: 'src',
});
const providerWith = (interactions: EvidenceInteraction[]): EvidenceProvider => ({
  async resolve(ids) {
    const known = new Map([[C.nmn, evidence('NMN')], [C.nr, evidence('NR')], [C.tmg, evidence('TMG')]]);
    return new Map(ids.filter((i) => known.has(i)).map((i) => [i, known.get(i)!]));
  },
  async unreviewed() { return []; },
  async interactions() { return interactions; },
});
const item = (compoundId: string, pricePaid: number | null, labelDoseMg: number | null = 300) =>
  ({ compoundId, labelDoseMg, deliveryFormat: 'standard_capsule' as const, pricePaid });
const run = (stackItems: StoredIntake['stackItems'], interactions = [record], over: Partial<StoredIntake> = {}) =>
  assembleAssessment({ goalTag: 'healthy_aging', stackItems, ...over }, providerWith(interactions));

test('NMN and NR together show the approved finding, on the Preview, the report and the email', async () => {
  const { preview, report } = await run([item(C.nmn, 45), item(C.nr, 40)]);
  const expected = [{ heading: 'NMN and NR overlap', body: WITH_COST, source_ids: ['covarrubias'] }];
  assert.deepEqual(preview.pathway_overlaps, expected);
  assert.deepEqual(report.pathway_overlaps, expected);
  assert.ok(renderReportEmail(report, 'https://x.test').text.includes(WITH_COST));
});

test('it changes nothing else: same score, same waste, same sections', async () => {
  const stack = [item(C.nmn, 45, 200), item(C.nr, 40)];
  const withIt = (await run(stack)).report;
  const without = (await run(stack, [])).report;
  assert.equal(withIt.pathway_overlaps.length, 1);
  assert.deepEqual({ ...withIt, pathway_overlaps: [] }, without);
  assert.equal(withIt.stop.length, 0, '§4d keeps Stop for two products of the SAME compound');
});

test('the cost appears only when every product involved has a stated price', async () => {
  const body = async (...a: Parameters<typeof run>) => (await run(...a)).report.pathway_overlaps[0].body;
  assert.equal(await body([item(C.nmn, 45), item(C.nr, null)]), WITHOUT_COST);
  assert.equal(await body([item(C.nmn, null), item(C.nr, null)]), WITHOUT_COST);
  // A monthly range is shared out to score with. It is never quoted back as what they pay.
  assert.equal(
    await body([item(C.nmn, 45), item(C.nr, null)], [record], { monthlySpend: { low: 60, high: 120 } }),
    WITHOUT_COST,
  );
  // Two NMN products and one NR: all three count.
  assert.match(await body([item(C.nmn, 45), item(C.nmn, 20), item(C.nr, 40)]), /about \$105 a month/);
});

test('an overlap does not need a dose', async () => {
  const { preview, report } = await run([item(C.nmn, 45, null), item(C.nr, 40, null)]);
  assert.equal(report.composite_score, null);
  assert.equal(report.pathway_overlaps.length, 1);
  assert.equal(preview.pathway_overlaps.length, 1);
});

test('nothing is said without both compounds, the reviewed record, its source, and approved wording', async () => {
  const none = async (...a: Parameters<typeof run>) =>
    assert.deepEqual((await run(...a)).report.pathway_overlaps, []);
  const both = [item(C.nmn, 45), item(C.nr, 40)];
  await none([item(C.nmn, 45), item(C.nmn, 40)]);
  await none(both, []);
  await none(both, [{ ...record, interactionType: 'synergistic' }]);
  await none(both, [{ ...record, sourceShortName: null }]);
  // A record for another pair must not borrow the sentence written for this one.
  await none([item(C.nmn, 45), item(C.tmg, 20)], [{ ...record, compoundIdB: C.tmg }]);
});

test('the same pair recorded twice, or the other way round, is said once', async () => {
  const flipped = { ...record, compoundIdA: C.nr, compoundIdB: C.nmn };
  assert.equal((await run([item(C.nr, 40), item(C.nmn, 45)], [flipped, record])).report.pathway_overlaps.length, 1);
});

// ---- is the sentence true of the evidence we hold? ------------------------------------------
test('"no study of the two taken together" is true of the reviewed sources', () => {
  // If this fails, a study of both was added. Good news, but the approved sentence is now false:
  // it needs new founder-approved wording (§11.3), not an edit to this test.
  for (const s of SEED_SOURCES) {
    const compounds = new Set(SEED_DOSE_RECORDS.filter((d) => d.sourceId === s.sourceId).map((d) => d.compoundId));
    assert.ok(!(compounds.has(C.nmn) && compounds.has(C.nr)), `tests both: ${s.citation}`);
  }
});

test('the database record this depends on exists, and the wording matches CLAIMS_COMPLIANCE §9', () => {
  const seeded = SEED_INTERACTION_RECORDS.find((r) => r.compoundIdA === C.nmn && r.compoundIdB === C.nr);
  assert.equal(seeded?.interactionType, 'redundant_pathway');
  const source = SEED_SOURCES.find((s) => s.sourceId === seeded?.sourceId);
  assert.ok(source?.citation.startsWith(SOURCE));
  const doc = readFileSync(new URL('../../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  assert.ok(doc.includes(WITH_COST.replace('Covarrubias AJ, et al.', '{source_short_name}').replace('85', '{amount}')));
});
