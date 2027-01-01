// Nothing the user types may vanish. A product that is dropped is not scored, not listed as
// unrecognized, and never mentioned: the user has no way to notice.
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
const parse = (text: string) => parseIntake(text, refs);
const SEPARATORS = ['\n', ', ', '; '];

test('every registry name and alias survives as the second item, with and without a dose', async () => {
  const names = SEED_COMPOUNDS.flatMap((c) => [c.canonicalName as string, ...((c.aliases as string[]) ?? [])]);
  assert.ok(names.length > 80 && names.includes('D3'));
  for (const name of names) {
    for (const sep of SEPARATORS) {
      for (const dose of ['', ' 500 mg', ' 500 mg $12']) {
        const items = await parse(`Berberine 1000 mg${sep}${name}${dose}`);
        assert.equal(items.length, 2, `"${name}${dose}" was lost after ${JSON.stringify(sep)}`);
        assert.equal(items[0].dose?.amount, 1000);
      }
    }
  }
});

test('short vitamin names survive, whether or not we know them', async () => {
  for (const name of ['D3', 'K2', 'B12', 'B6', 'B-12', 'd-3', 'Q10', 'P5P', 'C', 'D', 'E']) {
    for (const sep of SEPARATORS) {
      const items = await parse(`Berberine 1000 mg${sep}${name} 400 mg`);
      assert.equal(items.length, 2, `"${name}" was lost`);
      assert.equal(items[1].dose?.amount, 400, `"${name}" took the wrong dose`);
      assert.match(items[1].rawText, new RegExp(name, 'i'), 'the user must be able to see what they typed');
    }
  }
  const [, d3] = await parse('Berberine 1000 mg\nD3 3000 IU $12');
  assert.equal(d3.canonicalName, 'Vitamin D3');
  assert.deepEqual([d3.dose, d3.monthlyPrice, d3.confidence], [{ amount: 3000, unit: 'iu' }, 12, 'high']);
});

test('doses, counts and comments still belong to the item before them', async () => {
  for (const note of ['5000 IU', '500 mg', '1 scoop', '2 capsules', '2x daily', 'x2', 'x 2 daily', 'at night', '$45/mo', 'not sure of the dose', 'a 500 mg dose', 'maybe']) {
    for (const first of ['Vitamin D', 'NMN']) {
      assert.equal((await parse(`${first}, ${note}`)).length, 1, `"${note}" became its own item`);
    }
  }
  const [one, ...rest] = await parse('Vitamin D, 5000 IU');
  assert.equal(rest.length, 0);
  assert.deepEqual(one.dose, { amount: 5000, unit: 'iu' });
  assert.deepEqual((await parse('B12,500 mcg'))[0].dose, { amount: 500, unit: 'mcg' });
});
