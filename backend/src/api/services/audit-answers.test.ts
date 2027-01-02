// =============================================================================
// WHAT THE USER ANSWERED MUST REACH THE REPORT — and what nobody assessed must not look graded.
//
// Three defects found on 2026-12-31 by walking the real app end to end:
//   1. A stack with nothing reviewed (creatine + D3 + magnesium) reported 0/100 and $0–$0.
//   2. The monthly spend range was asked for, sent, and stripped by the API, so the Preview asked
//      for it again.
//   3. "Yes" to the medication question promised a clinician note that never appeared.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleAssessment,
  type EvidenceProvider,
  type ResolvedEvidence,
  type StoredIntake,
  type StoredStackItem,
} from './assessment-service.js';

const ev = (over: Partial<ResolvedEvidence>): ResolvedEvidence => ({
  canonicalName: 'X', goalTag: 'healthy_aging', rangeLowMg: 500, rangeHighMg: 1000,
  bioavailabilityAdjustmentFactor: 1, evidenceTier: 'A_strong', directionOfEvidence: 'positive',
  contributingSourceIds: ['s'], tierRationale: 'r', lastReviewed: '2026-07-20',
  reviewerName: 'Ziad Meras', sourceShortName: 'src', ...over,
});

// Both have a 500–1000 mg range, so 250 mg is half of the minimum: dosing accuracy 50.
const REVIEWED: Record<string, ResolvedEvidence> = {
  nmn: ev({ canonicalName: 'NMN' }),
  berberine: ev({ canonicalName: 'Berberine' }),
};
const UNREVIEWED: Record<string, string> = { creatine: 'Creatine', zinc: 'Zinc' };

const provider: EvidenceProvider = {
  async resolve(ids) {
    return new Map(ids.filter((id) => REVIEWED[id]).map((id) => [id, REVIEWED[id]]));
  },
  async unreviewed(ids) {
    return ids.filter((id) => UNREVIEWED[id]).map((id) => ({ compoundId: id, canonicalName: UNREVIEWED[id] }));
  },
  async interactions() {
    return [];
  },
};

const item = (compoundId: string | null, labelDoseMg: number | null, pricePaid: number | null = null): StoredStackItem => ({
  compoundId, labelDoseMg, deliveryFormat: 'standard_capsule', pricePaid,
});
const run = (stackItems: StoredStackItem[], over: Partial<StoredIntake> = {}) =>
  assembleAssessment({ goalTag: 'healthy_aging', stackItems, ...over }, provider);
const BAND = { low: 60, high: 120 };

// ---- 1. nothing scored ---------------------------------------------------------------------
test('nothing reviewed: the report carries no score and no waste, and says why', async () => {
  const { report } = await run([item('creatine', 5000, 20), item('zinc', 30, 10)]);
  assert.equal(report.composite_score, null, '0/100 is a verdict, and none was reached');
  assert.equal(report.total_estimated_annual_waste, null);
  assert.equal(report.coverage_note, null, '"This score covers 0 of the 2" describes no score');
  assert.equal(report.interpretation_note, null);
  assert.equal(
    report.not_scored_note,
    'We recognized 2 compounds in your stack, but none has been reviewed yet — so nothing here is scored.',
  );
});

test('a reviewed compound with no dose gets the missing-dose reason, not "none has been reviewed"', async () => {
  const { report, preview } = await run([item('nmn', null, 40), item('creatine', 5000, 20)]);
  assert.equal(report.composite_score, null);
  assert.match(report.not_scored_note ?? '', /came with a dose we could read/);
  assert.equal(preview.blocked_by, 'dose');
});

test('ANTI-VACUITY: a genuine score of zero still renders as 0, and a scored stack has no reason note', async () => {
  // The null must come from "nothing was scored", never from the number being falsy.
  const zero = await run([item('nmn', 5000, 40)]); // five times the top of the range → accuracy 0
  assert.equal(zero.report.composite_score, 0);
  assert.equal(zero.report.not_scored_note, null);

  const scored = await run([item('nmn', 700, 40)]);
  assert.equal(scored.report.composite_score, 100);
  assert.deepEqual(scored.report.total_estimated_annual_waste, { low: 0, high: 0 }, 'a real $0 is still a finding');
});

// ---- 2. the monthly range ------------------------------------------------------------------
test('a monthly range alone unlocks the score and a waste range', async () => {
  const { preview, report } = await run([item('nmn', 250), item('berberine', 700)], { monthlySpend: BAND });
  assert.equal(preview.sufficient_for_scoring, true);
  assert.equal(preview.blocked_by, null);
  assert.equal(preview.spend_efficiency_index, 75, 'equal shares: the mean of 50 and 100');
  // NMN's share is 60/2 = $30 to 120/2 = $60 a month, half of it short of the range:
  // $15–$30 a month, times the engine's own 0.6–1.0 band (UNDERDOSE_WASTE_BAND), times 12.
  assert.deepEqual(preview.estimated_annual_waste, { low: 108, high: 360 });
  assert.deepEqual(report.total_estimated_annual_waste, preview.estimated_annual_waste);
  assert.equal(report.composite_score, preview.spend_efficiency_index, 'both surfaces must agree');
});

test('ANTI-VACUITY: with neither a range nor a price the Preview still asks for spend', async () => {
  const { preview, report } = await run([item('nmn', 250), item('berberine', 700)]);
  assert.equal(preview.sufficient_for_scoring, false);
  assert.equal(preview.blocked_by, 'spend');
  assert.equal(preview.spend_efficiency_index, null);
  assert.equal(report.total_estimated_annual_waste, null, 'unknown spend is not $0 of waste');
});

test('the range is shared across every item, not only the ones we reviewed', async () => {
  // The range was their whole supplement bill. Charging all of it to NMN because the rest is
  // unreviewed would quadruple NMN's waste.
  const { report } = await run(
    [item('nmn', 250), item('creatine', 5000), item('zinc', 30), item(null, null)],
    { monthlySpend: BAND },
  );
  // $15–$30 a month is NMN's share, half wasted: 7.5 × 0.6 × 12 and 15 × 1.0 × 12.
  assert.deepEqual(report.total_estimated_annual_waste, { low: 54, high: 180 });
});

test('a stated price is used as given, and only the remainder is shared', async () => {
  const { report } = await run([item('nmn', 250, 40), item('berberine', 700)], { monthlySpend: BAND });
  // NMN costs exactly $40 whatever the range says, so its waste is the same as without one.
  const alone = await run([item('nmn', 250, 40)]);
  assert.deepEqual(report.total_estimated_annual_waste, alone.report.total_estimated_annual_waste);
  // Berberine takes 20–80, midpoint 50: (50 × 40 + 100 × 50) / 90.
  assert.equal(report.composite_score, 78);
});

test('prices on every item make the range irrelevant', async () => {
  const items = [item('nmn', 250, 40), item('berberine', 700, 20)];
  const withRange = await run(items, { monthlySpend: { low: 250, high: 400 } });
  const without = await run(items);
  assert.deepEqual(withRange, without);
});

test('an assumed share is disclosed, and never printed as a price the user gave', async () => {
  const { preview, report } = await run([item('nmn', 250), item('berberine', 700, 20)], { monthlySpend: BAND });
  assert.match(preview.spend_share_note ?? '', /even share of the monthly spend range you chose/);
  assert.equal(report.spend_share_note, preview.spend_share_note);
  assert.equal(report.adjust.find((r) => r.compound === 'NMN')?.monthly_cost, null);
  assert.equal(report.keep.find((r) => r.compound === 'Berberine')?.monthly_cost, 20);

  const priced = await run([item('nmn', 250, 40)], { monthlySpend: BAND });
  assert.equal(priced.preview.spend_share_note, null, 'nothing was assumed, so nothing is disclosed');
  assert.equal(priced.report.spend_share_note, null);
});

test('"Under $25" starts at zero and still counts as an answer', async () => {
  const { preview } = await run([item('nmn', 250)], { monthlySpend: { low: 0, high: 25 } });
  assert.equal(preview.spend_efficiency_index, 50);
  assert.deepEqual(preview.estimated_annual_waste, { low: 0, high: 150 });
});

test('stated prices above the whole range leave nothing to share, never a negative cost', async () => {
  const { preview, report } = await run([item('nmn', 250), item('creatine', 5000, 200)], { monthlySpend: BAND });
  assert.equal(preview.blocked_by, 'spend');
  assert.equal(report.total_estimated_annual_waste, null);
  assert.equal(report.spend_share_note, null);
});

test('spend cannot unlock a stack where nothing has been reviewed', async () => {
  const { preview } = await run([item('creatine', 5000), item('zinc', 30)], { monthlySpend: BAND });
  assert.equal(preview.sufficient_for_scoring, false);
  assert.equal(preview.blocked_by, 'review');
});

test('overlap: a total is stated only when every product in it has a price', async () => {
  const both = await run([item('nmn', 700, 40), item('nmn', 700, 30)]);
  assert.equal(both.preview.overlap_flags[0].approx_monthly_cost, 70);
  assert.match(both.preview.headline_finding, /approximately \$70\/month/);

  const one = await run([item('nmn', 700, 40), item('nmn', 700)], { monthlySpend: BAND });
  assert.equal(one.preview.overlap_flags[0].approx_monthly_cost, null);
  assert.doesNotMatch(one.preview.headline_finding, /\$/);
});

// ---- an unrecognized item is not silently missing -------------------------------------------
test('§4e: an item we could not recognize counts among the compounds entered', async () => {
  const { preview, report } = await run([item('nmn', 700, 40), item(null, 500), item(null, 50)]);
  const expected = 'This score and the waste estimate cover 1 of the 3 compounds you entered.';
  assert.equal(preview.coverage_note, expected);
  assert.equal(report.coverage_note, expected);
  assert.match(preview.headline_finding, /recognized 1 compound /, 'but it is not called recognized');
});

test('an unrecognized item does not inflate the "we recognized N" reason', async () => {
  const { report } = await run([item('creatine', 5000, 20), item(null, null)]);
  assert.match(report.not_scored_note ?? '', /^We recognized 1 compound in your stack/);
});

// ---- 3. the medication answer --------------------------------------------------------------
test('"yes" to the medication question puts a physician note on the report', async () => {
  const { report } = await run([item('nmn', 700, 40)], { safetyAnswer: 'yes' });
  assert.ok(report.clinician_note);
  assert.match(report.clinician_note.heading, /physician/);
  assert.match(report.clinician_note.body, /does not fully check your stack against any of these/);
  assert.equal(report.safety_flag, false, 'it is not the interaction flag, and must not raise it');
  assert.equal(report.composite_score, 100, 'and it must not move the score');
});

test('the note appears even when nothing in the stack could be scored', async () => {
  const { report } = await run([item('creatine', 5000, 20)], { safetyAnswer: 'yes' });
  assert.equal(report.composite_score, null);
  assert.ok(report.clinician_note, 'the promise was unconditional');
});

test('ANTI-VACUITY: no other answer, and no session from before the change, produces the note', async () => {
  for (const safetyAnswer of ['no', 'prefer_not_to_say', null, undefined] as const) {
    const { report } = await run([item('nmn', 700, 40)], { safetyAnswer });
    assert.equal(report.clinician_note, null, String(safetyAnswer));
  }
});
