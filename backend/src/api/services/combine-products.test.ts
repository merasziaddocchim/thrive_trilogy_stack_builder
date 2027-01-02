// Two bottles of one compound are one dose. Found on the live app, 2027-01-02: NMN 250 mg + NMN 250 mg,
// together inside the range, was "Stop" and $540 a year of waste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitExtras } from './combine-products.js';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type StoredStackItem } from './assessment-service.js';

const RANGE = { lowMg: 250, highMg: 500, studiedHighMg: 1200 };
const p = (doseMg: number, dollars = 10) => ({ doseMg, dollars });
const doses = (r: ReturnType<typeof splitExtras>) => [r.kept.map((x) => x.doseMg), r.extra.map((x) => x.doseMg)];

test('a product is extra only when the total is too high and the rest still reach the range', () => {
  for (const [products, kept, extra] of [
    [[250, 250], [250, 250], []], // inside the range together
    [[125, 125], [125, 125], []], // only together do they reach it
    [[500, 500], [500, 500], []], // above our range, but a study used it
    [[600, 700], [600], [700]], // above every study, and one is enough
    [[1300, 100], [1300], [100]], // the small one adds nothing the other does not cover
    [[400, 5000], [400], [5000]],
    [[500, 500, 500], [500, 500], [500]], // one goes, not two
    [[1000, 1000, 1000], [1000], [1000, 1000]],
    [[5000], [5000], []], // one product is never a duplicate
  ] as const) {
    assert.deepEqual(doses(splitExtras(products.map((d) => p(d)), RANGE)), [[...kept], [...extra]], products.join(' + '));
  }
});

test('too much in total, but neither bottle is enough alone: no product is spare', () => {
  const narrow = { lowMg: 900, highMg: 1500, studiedHighMg: 1500 };
  assert.deepEqual(doses(splitExtras([p(800), p(800)], narrow)), [[800, 800], []]);
});

test('between equals, the dearer one is the extra', () => {
  const { extra } = splitExtras([p(1000, 20), p(1000, 45)], RANGE);
  assert.deepEqual(extra, [p(1000, 45)]);
});

test('without a range nothing can be called extra', () => {
  assert.deepEqual(doses(splitExtras([p(900), p(900)], { lowMg: null, highMg: null, studiedHighMg: null })), [[900, 900], []]);
});

const NMN: ResolvedEvidence = {
  canonicalName: 'NMN', goalTag: 'metabolic_health', directionOfEvidence: 'positive', rangeLowMg: 250, rangeHighMg: 500,
  studiedDoses: { lowMg: 100, highMg: 1200 }, bioavailabilityAdjustmentFactor: 1, evidenceTier: 'C_limited', contributingSourceIds: ['s'],
  tierRationale: 'r', lastReviewed: '2026-07-20', reviewerName: 'Z', sourceShortName: 's',
};
const provider: EvidenceProvider = {
  async resolve(ids) { return new Map(ids.map((id) => [id, NMN])); },
  async unreviewed() { return []; },
  async interactions() { return []; },
};
const item = (labelDoseMg: number | null, pricePaid: number | null = null): StoredStackItem => ({ compoundId: 'nmn', labelDoseMg, deliveryFormat: null, pricePaid });
const run = (stackItems: StoredStackItem[], monthlySpend: { low: number; high: number } | null = null) =>
  assembleAssessment({ goalTag: 'metabolic_health', stackItems, monthlySpend }, provider);

test('the live case: two halves of one dose are kept, added up, and cost nothing in waste', async () => {
  const { report, preview } = await run([item(250, 40), item(250, 45)]);
  assert.deepEqual([report.stop.length, report.adjust.length, report.keep.length], [0, 0, 1]);
  assert.equal(report.keep[0].note, 'Your current intake of NMN is 500 mg, within the range we compare with (250–500 mg). This adds up your 2 products.');
  assert.equal(report.keep[0].monthly_cost, 85);
  assert.deepEqual(report.total_estimated_annual_waste, { low: 0, high: 0 });
  assert.equal(report.composite_score, 60);
  assert.equal(preview.overlap_flags[0].product_count, 2, 'the overlap itself is still stated');
});

test('a real extra goes to Stop, says why, and its whole price is waste', async () => {
  const { report } = await run([item(1000, 20), item(1000, 45)]);
  assert.equal(report.stop.length, 1);
  assert.equal(
    report.stop[0].reason,
    'Your products of this compound add up to 2000 mg a day, which is above the range we compare with and above every amount tested in the studies we reviewed. Without this 1000 mg product, the rest still add up to 1000 mg.',
  );
  assert.equal(report.stop[0].est_monthly_waste, 45);
  assert.deepEqual(report.total_estimated_annual_waste, { low: 540, high: 540 });
  assert.match(report.interpretation_note!, /^Some of your doses sit outside/);
  assert.ok(report.composite_score! < 50, 'the total, not each bottle, is what the score sees');
});

test('a product without a readable dose is named, never silently left out', async () => {
  const { report } = await run([item(300, 20), item(null, 20)]);
  assert.match(report.keep[0].note, /This counts 1 of your 2 products\. We couldn't read a daily dose for the rest\.$/);
  const single = await run([item(300, 20)]);
  assert.doesNotMatch(single.report.keep[0].note, /products/);
});

test('prices: a row has a price only when every product in it does, and the share counts each product', async () => {
  const { report } = await run([item(125, 40), item(50)], { low: 60, high: 100 });
  assert.equal(report.adjust[0].monthly_cost, null);
  // 175 mg is a studied dose, so nothing is waste; take one that is not.
  const low = await run([item(40, 40), item(20)], { low: 60, high: 100 });
  const w = low.report.total_estimated_annual_waste!;
  // 60 of 250 mg: 76% short. Row cost 40 + 20..60 a month. Band 0.6 to 1.0.
  assert.deepEqual(w, { low: Math.round(60 * 0.76 * 0.6 * 12), high: Math.round(100 * 0.76 * 12) });
});
