// The commonest ways to type one product, for every name in the registry. Reading more formats
// (2027-01-02) must not change any of these. "at night" once cost Omega-3 its match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntake } from './index.js';
import type { CompoundRef } from './types.js';
import { SEED_COMPOUNDS } from '../db/seed-data.js';

const refs: CompoundRef[] = SEED_COMPOUNDS.map((c) => ({
  compoundId: c.compoundId as string,
  canonicalName: c.canonicalName as string,
  aliases: (c.aliases as string[]) ?? [],
  defaultUnit: (c.defaultUnit as string | null) ?? null,
}));

test('every registry name keeps its match and its dose in every plain form', async () => {
  const wrong: string[] = [];
  for (const c of refs) {
    for (const name of [c.canonicalName, ...c.aliases]) {
      for (const [form, amount, price] of [
        ['{} 500 mg', 500, null],
        ['500 mg {}', 500, null],
        ['{} 500mg $20', 500, 20],
        ['{} 1,000 mg', 1000, null],
        ['{} 500 mg twice daily', 1000, null],
        ['{} 500 mg at night', 500, null],
        ['{} 500 mg in the morning with food', 500, null],
        ['{} 500 mg, 60 capsules', 500, null],
        ['{} 1 scoop', null, null],
      ] as const) {
        const text = form.replace('{}', name);
        const items = await parseIntake(text, refs);
        const [i] = items;
        if (items.length !== 1 || i.compoundId !== c.compoundId || (i.dose?.amount ?? null) !== amount || i.monthlyPrice !== price) {
          wrong.push(`${text} -> ${items.map((x) => `${x.canonicalName} ${x.dose?.amount}`).join(' | ')}`);
        }
      }
    }
  }
  assert.deepEqual(wrong, []);
});
