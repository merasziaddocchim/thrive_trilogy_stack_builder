// What a person takes PER DAY, read from the ways people actually write it.
//
// Every line here was typed into the live app on 2027-01-02. Most came back wrong under a green
// "Recognized" badge: "3 times a day" was ignored, "1 gram" was 1 mg, "2,5 g" was 5 g, and everything
// after "and" disappeared. The rule now: read it, or ask. Never guess.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntake } from './index.js';
import type { CompoundRef, ParsedItem } from './types.js';
import { SEED_COMPOUNDS } from '../db/seed-data.js';

const refs: CompoundRef[] = SEED_COMPOUNDS.map((c) => ({
  compoundId: c.compoundId as string,
  canonicalName: c.canonicalName as string,
  aliases: (c.aliases as string[]) ?? [],
  defaultUnit: (c.defaultUnit as string | null) ?? null,
}));
const parse = (text: string) => parseIntake(text, refs);
/** "Berberine 1500mg", "NMN ?" when it has to be asked, "NMN -" when no dose was given. */
const brief = (i: ParsedItem) =>
  `${(i.canonicalName ?? `[${i.rawText}]`).split(' (')[0]} ${i.dose ? `${i.dose.amount}${i.dose.unit}` : i.doseState === 'unclear' ? '?' : '-'}`;

async function check(cases: ReadonlyArray<readonly [string, ...string[]]>) {
  const wrong: string[] = [];
  for (const [text, ...expected] of cases) {
    const got = (await parse(text)).map(brief);
    if (JSON.stringify(got) !== JSON.stringify(expected)) wrong.push(`${JSON.stringify(text)}: got ${got.join(' | ')}, wanted ${expected.join(' | ')}`);
  }
  assert.deepEqual(wrong, []);
}

test('how often: a dose taken several times a day is added up', () =>
  check([
    ['Berberine 500 mg 3 times a day', 'Berberine 1500mg'],
    ['berberine 500mg 3 times daily', 'Berberine 1500mg'],
    ['berberine 500 mg, three times a day', 'Berberine 1500mg'],
    ['berberine 500mg 3x/day', 'Berberine 1500mg'],
    ['berberine 500mg 3x day', 'Berberine 1500mg'],
    ['berberine 500 mg TID', 'Berberine 1500mg'],
    ['berberine 500mg x3', 'Berberine 1500mg'],
    ['berberine 500 mg x 3 daily', 'Berberine 1500mg'],
    ['berberine 2 x 500 mg', 'Berberine 1000mg'],
    ['berberine 500 mg every 8 hours', 'Berberine 1500mg'],
    ['berberine 500 three times a day', 'Berberine 1500mg'],
    ['NMN 500 mg BID', 'NMN 1000mg'],
    ['NMN 500 mg morning and night', 'NMN 1000mg'],
    ['NMN 500 mg with breakfast and dinner', 'NMN 1000mg'],
    ['NMN 500 mg AM/PM', 'NMN 1000mg'],
    ['NMN 250mg 4x per day', 'NMN 1000mg'],
    ['NMN 500 mg twice daily', 'NMN 1000mg'],
    ['NMN 2 capsules of 250 mg', 'NMN 500mg'],
    ['NMN 250 mg each, 2 capsules', 'NMN 500mg'],
    ['NMN 500mg 2/day', 'NMN 1000mg'],
    ['Berberine 500mg 3xday', 'Berberine 1500mg'],
    ['creatine 5g 2x a day for a week', 'Creatine 10g'],
    ['Berberine 500mg, take 3 a day', 'Berberine 1500mg'],
    ['two 500mg berberine', 'Berberine 1000mg'],
    ['TMG 500mg x 2, $12', 'TMG 1000mg'],
    ['NMN 500mg at 8am and 500mg at 2pm', 'NMN 1000mg'],
    ['alpha lipoic acid 300mg x2/day', 'Alpha-lipoic acid 600mg'],
  ]));

test('how often: once a day stays as typed', () =>
  check([
    ['NMN 500 mg daily', 'NMN 500mg'],
    ['NMN 500 mg once a day', 'NMN 500mg'],
    ['NMN 500mg/day', 'NMN 500mg'],
    ['NMN 500/day', 'NMN 500mg'],
    ['NMN 500 a day', 'NMN 500mg'],
    ['NMN 500 mg in the morning', 'NMN 500mg'],
    ['I take nmn 500 in the morning', 'NMN 500mg'],
    ['NMN 500 mg with food before bed', 'NMN 500mg'],
    ['NMN 500 mg 1 capsule', 'NMN 500mg'],
    ['TMG 500mg, 90 Capsules', 'TMG 500mg'],
    ['NMN 500 mg x 60 caps', 'NMN 500mg'],
    ['NMN 500 mg $45 monthly', 'NMN 500mg'],
    ['NMN 500 mg $45 per month', 'NMN 500mg'],
  ]));

test('less than daily becomes a daily average', () =>
  check([
    ['vitamin D3 50,000 IU once a week', 'Vitamin D3 7143iu'],
    ['vitamin D 50000 IU weekly', 'Vitamin D3 7143iu'],
    ['vitamin D 10,000 IU once a week', 'Vitamin D3 1429iu'],
    ['NMN 500 mg every other day', 'NMN 250mg'],
    ['NMN 700 mg 3x/week', 'NMN 300mg'],
    ['Vitamin D 7000IU 5x week', 'Vitamin D3 5000iu'],
    ['creatine 7 g 5 days a week', 'Creatine 5g'],
    ['Fisetin 1500 mg 2 days per month', 'Fisetin 100mg'],
    ['vitamin D 60000 IU once a month', 'Vitamin D3 2000iu'],
  ]));

test('a stated total is never multiplied again', () =>
  check([
    ['berberine 1500 mg (3 x 500 mg)', 'Berberine 1500mg'],
    ['berberine 1500 mg, 500 mg 3x a day', 'Berberine 1500mg'],
    ['1500mg berberine per day (3 x 500)', 'Berberine 1500mg'],
    ['berberine 1500 mg split in 3 doses', 'Berberine 1500mg'],
    ['berberine 1500 mg total, 3 times a day', 'Berberine 1500mg'],
    ['vitamin D3 125 mcg (5000 IU)', 'Vitamin D3 125mcg'],
    ['vitamin D3 5000 IU (125 mcg)', 'Vitamin D3 5000iu'],
  ]));

test('units written as words, and numbers as people write them outside the US', () =>
  check([
    ['NMN 1 gram', 'NMN 1g'],
    ['creatine 5 grams', 'Creatine 5g'],
    ['creatine 5gm', 'Creatine 5g'],
    ['NMN 500 milligrams', 'NMN 500mg'],
    ['vitamin D 25 micrograms', 'Vitamin D3 25mcg'],
    ['vitamin D 25 μg', 'Vitamin D3 25mcg'],
    ['vitamin D 25 ug', 'Vitamin D3 25mcg'],
    ['vitamine D 2000 UI', 'Vitamin D3 2000iu'],
    ['creatine 2,5 g', 'Creatine 2.5g'],
    ['creatine 0,5 g', 'Creatine 0.5g'],
    ['créatine 2,5 grammes', 'Creatine 2.5g'],
    ['creatine 2,5', 'Creatine 2.5g'],
    ['NMN 1 000 mg', 'NMN 1000mg'],
    ['vitamin D 50 000 IU once a week', 'Vitamin D3 7143iu'],
    ['NMN .5 g', 'NMN 0.5g'],
    ['NMN 1/2 g', 'NMN 0.5g'],
    ['NMN ½ g', 'NMN 0.5g'],
    ['creatine 2,5 g, TMG 1,5 g', 'Creatine 2.5g', 'TMG 1.5g'],
  ]));

test('when the daily dose cannot be known, it is asked for', () =>
  check([
    ['NMN 250-500 mg', 'NMN ?'],
    ['NMN 250–500mg', 'NMN ?'],
    ['NMN 250 to 500 mg', 'NMN ?'],
    ['TMG 500 mg 2 capsules', 'TMG ?'],
    ['NMN 250 mg, 2 capsules a day', 'NMN ?'],
    ['berberine 500 mg with each meal', 'Berberine ?'],
    ['NMN 500 mg as needed', 'NMN ?'],
    ['berberine 1.500 mg', 'Berberine ?'],
    ['NMN 1 500 mg', 'NMN ?'],
    ['creatine 1 teaspoon', 'Creatine -'],
    ['creatine 5000', 'Creatine ?'],
    ['NMN 500 mg morning, 250 mg night', 'NMN ?'],
    ['NMN 500 mg daily, 3 times', 'NMN ?'],
    ['berberine 500mg 2-3 times a day', 'Berberine ?'],
    ['berberine 500mg, 1 or 2 capsules', 'Berberine ?'],
    ['Resveratrol 500 mg (Mon, Wed, Fri)', 'Resveratrol ?'],
  ]));

test('several products on one line all survive', () =>
  check([
    ['NMN 500mg and resveratrol 500mg', 'NMN 500mg', 'Resveratrol 500mg'],
    ['NMN 500 mg + TMG 500 mg + resveratrol 250 mg', 'NMN 500mg', 'TMG 500mg', 'Resveratrol 250mg'],
    ['nmn 500 & berberine 500', 'NMN 500mg', 'Berberine 500mg'],
    ['NMN 500mg / TMG 1000mg / Creatine 5g', 'NMN 500mg', 'TMG 1000mg', 'Creatine 5g'],
    ['NMN 500mg. Berberine 1000mg. Creatine 5g.', 'NMN 500mg', 'Berberine 1000mg', 'Creatine 5g'],
    ['NMN 500mg TMG 1000mg creatine 5g', 'NMN 500mg', 'TMG 1000mg', 'Creatine 5g'],
    ['nmn 500 berberine 500', 'NMN 500mg', 'Berberine 500mg'],
    ['500mg NMN 1000mg TMG', 'NMN 500mg', 'TMG 1000mg'],
    ['500 mg NMN and 1000 mg TMG', 'NMN 500mg', 'TMG 1000mg'],
    ['NMN 500mg with TMG 1000mg', 'NMN 500mg', 'TMG 1000mg'],
    ['d3 5000 and a multivitamin', 'Vitamin D3 5000iu', '[a multivitamin] -'],
    ["NMN 500mg and lion's mane 1000mg", 'NMN 500mg', "[lion's mane 1000mg] 1000mg"],
    ["NMN 500mg lion's mane 1000mg", 'NMN 500mg', "[lion's mane 1000mg] 1000mg"],
    ['vitamin D3 + K2', 'Vitamin D3 -', 'Vitamin K2 -'],
    ['NMN and creatine 5 g', 'NMN -', 'Creatine 5g'],
    ['NMN+TMG', 'NMN -', 'TMG -'],
    ['Metformin 500mg twice daily and berberine 500mg', '[Metformin 500mg twice daily] 1000mg', 'Berberine 500mg'],
    ['zinc 50mg w copper 2mg', 'Zinc 50mg', '[copper 2mg] 2mg'],
    ['vitamins C and D', 'Vitamin C -', 'Vitamin D3 -'],
    ['calcium, magnesium and zinc', '[calcium] -', 'Magnesium -', 'Zinc -'],
    ['Vitamin D3 5,000 IU + K2 100 mcg', 'Vitamin D3 5000iu', 'Vitamin K2 100mcg'],
    ['vitamin C 500 and vitamin D 2000', 'Vitamin C 500mg', 'Vitamin D3 2000iu'],
  ]));

test('one dose for a combined product is not handed to one of its parts', () =>
  check([
    ['D3/K2 5000 IU', 'Vitamin D3 ?', 'Vitamin K2 ?'],
    ['NMN/resveratrol 500mg', 'NMN ?', 'Resveratrol ?'],
    ['NMN with TMG 500/500', 'NMN ?', 'TMG ?'],
  ]));

test('ANTI-VACUITY: words that only look like a join do not split a product', () =>
  check([
    ['NMN 500 mg morning and night', 'NMN 1000mg'],
    ['NMN 500mg/day', 'NMN 500mg'],
    ['NAD+ 500 mg', 'NAD+ 500mg'],
    ['fish oil EPA/DHA 1000 mg', 'Omega-3 1000mg'],
    ['berberine 400 mg with milk thistle', 'Berberine 400mg'],
    ['magnesium glycinate and threonate 300 mg', 'Magnesium 300mg'],
    ['NMN 250mg (Renue by Science, sublingual) - about $45/mo', 'NMN 250mg'],
    ['NMN 500 mg Renue by Science', 'NMN 500mg'],
    ['vit. D 2000 IU', 'Vitamin D3 2000iu'],
    ['omega 3-6-9 1000 mg', 'Omega-3 1000mg'],
    ['calcium alpha-ketoglutarate 1000 mg', 'Ca-AKG 1000mg'],
  ]));

test('a product whose name is made of everyday words is not swallowed', async () => {
  const items = await parse('NMN 500 mg\nOne A Day\nOmega-3 1 g');
  assert.equal(items.length, 3);
});

test('the user still sees exactly what they typed for each product', async () => {
  const items = await parse('NMN 500mg and resveratrol 2,5 g 3 times a day');
  assert.deepEqual(items.map((i) => i.rawText), ['NMN 500mg', 'resveratrol 2,5 g 3 times a day']);
  assert.deepEqual(items[1].dose, { amount: 7.5, unit: 'g' });
});

test('an unclear dose never lowers the match, and is never scored', async () => {
  const [item] = await parse('NMN 250-500 mg');
  assert.equal(item.confidence, 'high');
  assert.equal(item.dose, null);
});

test('long and hostile text is still read quickly', async () => {
  const t = Date.now();
  for (const text of ['1,'.repeat(2490), 'a and '.repeat(830), '1/2 '.repeat(1250), 'NMN 500mg '.repeat(500), '9'.repeat(5000), '3x '.repeat(1600), '. a'.repeat(1600)]) await parse(text);
  assert.ok(Date.now() - t < 4000, `took ${Date.now() - t} ms`);
});
