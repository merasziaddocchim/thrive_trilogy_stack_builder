// =============================================================================
// WRONG MATCHES — a name must not be accepted as a different compound.
//
// Found 2026-12-31 by typing common supplements into production: "nicotinamide" was accepted as
// NMN and "vitamin b3" as Vitamin D3, both at HIGH confidence, so the Confirm screen showed a
// green "Recognized" and the report scored a compound the user does not take.
//
// Run against the real registry (SEED_COMPOUNDS), because every one of these is a collision with
// a label that is actually in it.
// =============================================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntake } from './index.js';
import { matchCompound, NOT_IN_REGISTRY } from './matcher.js';
import type { CompoundRef } from './types.js';
import { SEED_COMPOUNDS } from '../db/seed-data.js';

const refs: CompoundRef[] = SEED_COMPOUNDS.map((c) => ({
  compoundId: c.compoundId as string,
  canonicalName: c.canonicalName as string,
  aliases: (c.aliases as string[]) ?? [],
  defaultUnit: (c.defaultUnit as string | null) ?? null,
}));
const match = (input: string) => matchCompound(input, refs);

test('the two reported cases: nicotinamide is not NMN, vitamin B3 is not vitamin D3', () => {
  assert.equal(match('nicotinamide').compound, null);
  assert.equal(match('vitamin b3').compound, null);
});

test('a vitamin code is compared whole: a different code is a different vitamin', () => {
  for (const v of ['vitamin b1', 'vitamin b2', 'vitamin b3', 'vitamin b5', 'vitamin b6', 'vitamin b7',
    'vitamin b9', 'vitamin k1', 'vitamin a', 'vitamin e', 'omega 6']) {
    assert.equal(match(v).confidence, 'unmatched', `${v} is not in the registry`);
  }
});

test('ANTI-VACUITY: the vitamins that ARE in the registry still match', () => {
  for (const [input, expected] of [
    ['vitamin d3', 'Vitamin D3'], ['vitamin d', 'Vitamin D3'], ['d3', 'Vitamin D3'],
    ['vitamin b12', 'Vitamin B12'], ['b12', 'Vitamin B12'], ['vitamin b 12', 'Vitamin B12'],
    ['vitamin k2', 'Vitamin K2'], ['k2', 'Vitamin K2'], ['vitamin k2 mk7', 'Vitamin K2'],
    ['vitamin c', 'Vitamin C'], ['q10', 'CoQ10'],
  ] as const) {
    const m = match(input);
    assert.equal(m.compound?.canonicalName, expected, input);
    assert.equal(m.confidence, 'high', input);
  }
});

test('an incomplete code is offered as a guess, not accepted', () => {
  // "vitamin k" does not say K1 or K2; "vitamin d2" is not D3 but reaches its "vitamin D" alias.
  for (const [input, guess] of [['vitamin k', 'Vitamin K2'], ['vitamin b', 'Vitamin B12'], ['vitamin d2', 'Vitamin D3']] as const) {
    const m = match(input);
    assert.equal(m.confidence, 'low', input);
    assert.equal(m.compound?.canonicalName, guess, input);
  }
});

test('part of a name is offered as a guess, not accepted', () => {
  for (const [input, guess] of [
    ['vitamin', 'Vitamin D3'],
    ['choline', 'Citicoline'],
    ['urolithin', 'Urolithin A'],
    ['green tea', 'Green tea extract'],
  ] as const) {
    const m = match(input);
    assert.equal(m.confidence, 'low', input);
    assert.equal(m.compound?.canonicalName, guess, `${input} should still show its best guess`);
  }
});

test('ANTI-VACUITY: extra words around a full name still auto-accept', () => {
  // The rule is directional. If it applied both ways, every brand or format note would demote.
  for (const [input, expected] of [
    ['nmn sublingual', 'NMN (Nicotinamide Mononucleotide)'],
    ['tru niagen pro', 'NR (Nicotinamide Riboside)'],
    ['marine collagen', 'Collagen'],
    ['zinc picolinate', 'Zinc'],
    ['magnesium l threonate', 'Magnesium'],
  ] as const) {
    const m = match(input);
    assert.equal(m.confidence, 'high', input);
    assert.equal(m.compound?.canonicalName, expected, input);
  }
});

test('names of compounds the registry does not hold resolve to unmatched', () => {
  for (const name of NOT_IN_REGISTRY) {
    const m = match(name);
    assert.equal(m.confidence, 'unmatched', name);
    assert.equal(m.compound, null, `${name} must not carry a neighbouring compound`);
  }
});

test('no NOT_IN_REGISTRY entry is actually in the registry', () => {
  // Fails the day one of these is added as a compound, which is when its entry must be removed.
  const labels = new Set(refs.flatMap((r) => [r.canonicalName, ...r.aliases]).map((l) => l.toLowerCase()));
  assert.deepEqual([...NOT_IN_REGISTRY].filter((n) => labels.has(n)), []);
});

test('an exact registry label wins over NOT_IN_REGISTRY', () => {
  const withNiacin = [...refs, { compoundId: 'x', canonicalName: 'Niacin', aliases: [], defaultUnit: 'mg' }];
  assert.equal(matchCompound('niacin', withNiacin).compound?.canonicalName, 'Niacin');
});

test('spacing does not change identity', () => {
  for (const [input, expected] of [
    ['coq 10', 'CoQ10'], ['co q10', 'CoQ10'], ['omega3', 'Omega-3'], ['mk7', 'Vitamin K2'], ['ksm66', 'Ashwagandha'],
  ] as const) {
    const m = match(input);
    assert.equal(m.confidence, 'high', input);
    assert.equal(m.compound?.canonicalName, expected, input);
  }
});

test('every registry label, typed on its own, comes back as itself with no invented dose', async () => {
  // The whole-registry sweep through the REAL entry point. matchCompound alone cannot see the
  // extractor taking a digit out of the name before the matcher runs.
  const wrong: string[] = [];
  for (const r of refs) {
    for (const label of [r.canonicalName, ...r.aliases]) {
      const [item] = await parseIntake(label, refs);
      if (item.compoundId !== r.compoundId || item.confidence !== 'high' || item.dose != null) {
        wrong.push(`${label} -> ${item.canonicalName} ${item.confidence} ${JSON.stringify(item.dose)}`);
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test('common supplements we do not hold are never offered as something else', async () => {
  // Each of these came back as a guess on 2027-01-02. The names mean one specific, different substance.
  for (const name of [
    'beta-alanine', 'L-citrulline', 'citrulline', 'L-tyrosine', 'L-arginine', 'L-glutamine', 'glutamine', 'carnitine', 'L-lysine', 'lysine',
    'leucine', 'EAA', 'casein', 'biotin', 'thiamine', 'pantothenic acid', 'methylfolate', 'folinic acid', 'calcium citrate', 'strontium',
    'zeaxanthin', 'grape seed extract', 'nicotine', 'dihydroberberine', 'NADH', 'NRH', 'cystine', 'cysteine', 'methionine', 'theacrine', 'uridine',
  ]) {
    const [item] = await parseIntake(`${name} 500 mg`, refs);
    assert.equal(item.compoundId, null, `${name} became ${item.canonicalName}`);
    assert.equal(item.confidence, 'unmatched');
  }
});
