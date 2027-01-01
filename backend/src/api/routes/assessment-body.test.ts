// The boundary where two of the audit's answers were lost (2026-12-31). zod strips keys it does
// not know WITHOUT an error, so `monthly_spend` and `safety_flag` were sent by the frontend,
// accepted with a 201, and never stored. Service-level tests could not see that: they start from
// an intake that already has the answers in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ??= 'postgres://user:pass@localhost:5432/db';
const { assessmentSchema, toStoredIntake } = await import('./assessment.js');

// Exactly what frontend build-payload.ts sends.
const body = {
  stack_items: [
    { compound_id: 'c0000000-0000-4000-8000-000000000001', canonical_name: 'NMN', dose: { amount: 0.5, unit: 'g' }, delivery_format: null, monthly_price: null },
    { compound_id: null, canonical_name: null, dose: null, delivery_format: null, monthly_price: null },
  ],
  user_profile: {
    priority_goal: 'healthy_aging',
    routine: { diet: null, activity: null, sleep: null },
    monthly_spend: { low: 60, high: 120 },
    audit_focus: 'Reduce waste',
    safety_flag: 'yes',
  },
};

test('the spend range and the medication answer survive validation and are stored', () => {
  const stored = toStoredIntake(assessmentSchema.parse(body));
  assert.deepEqual(stored.monthlySpend, { low: 60, high: 120 });
  assert.equal(stored.safetyAnswer, 'yes');
  assert.equal(stored.goalTag, 'healthy_aging');
  assert.equal(stored.stackItems[0].labelDoseMg, 500);
  assert.equal(stored.stackItems.length, 2, 'an unrecognized item is kept: it is part of the spend');
});

test('skipped answers are stored as null, and an absent profile is accepted', () => {
  const skipped = { ...body, user_profile: { ...body.user_profile, monthly_spend: null, safety_flag: null } };
  for (const b of [skipped, { stack_items: body.stack_items }]) {
    const stored = toStoredIntake(assessmentSchema.parse(b));
    assert.equal(stored.monthlySpend, null);
    assert.equal(stored.safetyAnswer, null);
  }
});

test('malformed answers are refused rather than stored', () => {
  const withProfile = (p: object) => assessmentSchema.safeParse({ stack_items: [], user_profile: p }).success;
  assert.equal(withProfile({ monthly_spend: { low: 120, high: 60 } }), false, 'inverted range');
  assert.equal(withProfile({ monthly_spend: { low: -5, high: 60 } }), false, 'negative');
  assert.equal(withProfile({ safety_flag: 'warfarin' }), false, 'only the three offered answers');
  assert.equal(withProfile({ monthly_spend: { low: 0, high: 25 } }), true, '"Under $25" is valid');
});
