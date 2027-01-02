// The live app said nothing about 20 g of berberine a day, never mentioned pregnancy, and offered berberine
// for sale on the same page (audit, 2027-01-02).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAUTIONS } from './safety-notes.js';
import { CAUTIONS as TEXT, clinicianNote, SAFETY_NOTES_HEADING, SAFETY_NOTES_INTRO } from './claim-templates.js';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type SafetyAnswer, type StoredStackItem } from '../api/services/assessment-service.js';
import { renderReportEmail } from '../api/services/report-email.js';
import { BATCH2_COMPOUND_IDS as B, SEED_COMPOUND_IDS as C, SEED_COMPOUNDS } from '../db/seed-data.js';

const base: ResolvedEvidence = {
  canonicalName: 'Berberine', goalTag: 'metabolic_health', directionOfEvidence: 'positive', rangeLowMg: 900, rangeHighMg: 1500,
  studiedDoses: { lowMg: 500, highMg: 1500 }, bioavailabilityAdjustmentFactor: 1, evidenceTier: 'A_strong', contributingSourceIds: ['s'],
  tierRationale: 'r', lastReviewed: '2026-07-20', reviewerName: 'Z', sourceShortName: 's',
};
const REVIEWED = new Map<string, ResolvedEvidence>([
  [C.berberine, base],
  [C.nmn, { ...base, canonicalName: 'NMN', rangeLowMg: 250, rangeHighMg: 500, studiedDoses: { lowMg: 100, highMg: 1200 } }],
  [C.tmg, { ...base, canonicalName: 'TMG', rangeLowMg: 1500, rangeHighMg: 6000, studiedDoses: { lowMg: 2500, highMg: 6000 } }],
  [C.resveratrol, { ...base, canonicalName: 'Resveratrol', directionOfEvidence: 'negative' }],
]);
const provider: EvidenceProvider = {
  async resolve(ids) { return new Map(ids.flatMap((id) => (REVIEWED.has(id) ? [[id, REVIEWED.get(id)!] as const] : []))); },
  async unreviewed(ids) { return SEED_COMPOUNDS.filter((c) => ids.includes(c.compoundId!) && !REVIEWED.has(c.compoundId!)).map((c) => ({ compoundId: c.compoundId!, canonicalName: c.canonicalName })); },
  async interactions() { return []; },
};
const item = (compoundId: string, labelDoseMg: number | null): StoredStackItem => ({ compoundId, labelDoseMg, deliveryFormat: null, pricePaid: 20 });
const run = (stackItems: StoredStackItem[], safetyAnswer: SafetyAnswer | null = null) =>
  assembleAssessment({ goalTag: 'metabolic_health', stackItems, safetyAnswer }, provider);
const texts = async (...items: StoredStackItem[]) => (await run(items)).report.safety_notes?.items.map((n) => n.text) ?? [];

test('more than every study tested is said first, on every surface, and moves no score', async () => {
  const { report, preview } = await run([item(C.nmn, 20_000)]);
  const note = report.safety_notes!.items[0];
  assert.equal(
    note.text,
    "Your daily total is 20000 mg of NMN. That is above the range we compare with and above every amount tested in the studies we reviewed, so we can't say it is safe. Talk to a physician before going on with this amount.",
  );
  assert.deepEqual(preview.safety_notes, report.safety_notes);
  const mail = renderReportEmail(report, 'https://x.test').text;
  assert.ok(mail.includes(note.text) && mail.indexOf(note.text) < mail.toLowerCase().indexOf('spend efficiency index'));
});

test('silent up to the higher of our range and the studies; products are added up', async () => {
  assert.deepEqual(await texts(item(C.nmn, 1200)), [], 'above our range, but a study tested it');
  assert.equal((await texts(item(C.nmn, 1201))).length, 1);
  assert.match((await texts(item(C.nmn, 700), item(C.nmn, 700)))[0], /daily total is 1400 mg/);
  assert.match((await texts(item(C.nmn, 1300), item(C.nmn, null)))[0], /daily total is at least 1300 mg/);
  assert.deepEqual(await texts(item(C.nmn, null)), []);
});

test('US upper limits are stated for zinc, selenium and vitamin C although we have not reviewed them', async () => {
  for (const [id, at, over, unit] of [[B.zinc, 40, 100, '100 mg'], [B.selenium, 0.4, 0.8, '800 mcg'], [B.vitaminC, 2000, 5000, '5000 mg']] as const) {
    assert.deepEqual(await texts(item(id, at)), []);
    const { report } = await run([item(id, over)]);
    const [note] = report.safety_notes!.items;
    assert.ok(note.text.startsWith(`Your supplements add up to ${unit} of `), note.text);
    assert.match(note.source!.url!, /^https:\/\/ods\.od\.nih\.gov\//);
    assert.equal(report.composite_score, null, 'a note is not a score');
    assert.equal(report.not_yet_reviewed.compounds.length, 1, '§4e: it still counts as not reviewed');
  }
});

test('a published caution shows whatever the dose, with the page it comes from', async () => {
  assert.deepEqual([...CAUTIONS.values()].map((c) => c.text).sort(), Object.values(TEXT).sort());
  for (const [id, caution] of CAUTIONS) {
    const { report, preview } = await run([item(id, null)]);
    assert.deepEqual(report.safety_notes!.items.map((n) => [n.text, n.source]), [[caution.text, caution.source]]);
    assert.deepEqual(preview.safety_notes, report.safety_notes);
    assert.match(caution.source.url!, /^https:\/\/(www\.nccih\.nih\.gov|doi\.org)\//);
  }
  assert.equal((await run([item(C.tmg, 2000)])).report.safety_notes, null, 'and nothing where there is nothing to say');
});

test('a product link is never offered where the report says stop, too much, or be careful', async () => {
  const links = async (items: StoredStackItem[], answer: SafetyAnswer | null = null) => {
    const { start_section: s, article_links } = (await run(items, answer)).report;
    return [...new Set([...s.tier1.map((g) => g.compound), ...s.tier3.map((b) => b.product), ...article_links.start_roundups.map((g) => g.compound)])];
  };
  assert.deepEqual(await links([item(C.berberine, 1000)]), ['Berberine']);
  assert.deepEqual(await links([item(C.berberine, 20_000)]), [], 'too much');
  assert.deepEqual(await links([item(C.berberine, 1000)], 'yes'), [], 'pregnant, on a medication, or with a condition');
  assert.deepEqual(await links([item(C.berberine, 1000)], 'no'), ['Berberine']);
  assert.deepEqual(await links([item(C.resveratrol, 1000)]), [], 'under Stop');
  assert.ok((await links([item(C.nmn, 300), item(C.tmg, 2000)])).includes('Morning Bundle'));
  assert.deepEqual(await links([item(C.nmn, 20_000), item(C.tmg, 2000)]), ['TMG'], 'and no bundle that holds it');
  assert.deepEqual(await links([item(B.quercetin, 500)]), [], 'nothing scored, nothing sold');
});

test('the question, the note and the legal pages all name pregnancy', async () => {
  const read = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8');
  assert.match(read('frontend/src/components/assessment/SafetyStep.tsx'), /Are you pregnant or breastfeeding, do you take a medication, or do you have a condition/);
  assert.match(clinicianNote().body, /you are pregnant or breastfeeding, take a medication, or have a condition/);
  assert.match(read('frontend/src/lib/legal-content.ts'), /whether you are pregnant or breastfeeding, take a medication, or have a condition/);
});

test('every sentence is word for word the one in CLAIMS_COMPLIANCE §4i', async () => {
  const rules = readFileSync(new URL('../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  const shown = [
    SAFETY_NOTES_HEADING, SAFETY_NOTES_INTRO, ...Object.values(TEXT), clinicianNote().body,
    ...(await texts(item(C.nmn, 20_000), item(B.zinc, 100), item(B.selenium, 0.8), item(B.vitaminC, 5000))),
  ];
  for (const s of shown) assert.ok(rules.includes(s), `missing from CLAIMS_COMPLIANCE: ${s}`);
});
