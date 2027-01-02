// What the public pages say about the app must be what the app does. On 2027-01-02 the methodology page
// still described a grading rule replaced in July, and all three examples on the home page showed
// findings the app would never give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { doseComparison, nmnNrOverlapNote, withinRangeNote } from './claim-templates.js';
import { EVIDENCE_CEILINGS } from '../scoring-engine/index.js';
import { EVIDENCE_PACKS } from '../db/evidence-packs.js';
import { EVIDENCE_UPDATES } from '../db/evidence-updates.js';
import { SEED_COMPOUND_IDS as C, SEED_SCORING_PARAMETERS, SEED_SOURCES } from '../db/seed-data.js';

const read = (path: string) =>
  readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8').replace(/\\'/g, "'").replace(/\s+/g, ' ');
const constants = read('frontend/src/lib/constants.ts');
const result = (id: string, goal: string) => SEED_SCORING_PARAMETERS.find((p) => p.compoundId === id && p.goalTag === goal)!;

test('the home page examples are findings the app really gives', () => {
  const berberine = result(C.berberine, 'metabolic_health');
  assert.equal(berberine.evidenceTier, 'A_strong');
  const low = berberine.recommendedRangeLowMg!;
  const resveratrol = result(C.resveratrol, 'metabolic_health');
  assert.equal(resveratrol.evidenceTier, 'C_limited');
  assert.equal(resveratrol.directionOfEvidence, 'mixed');
  const overlap = nmnNrOverlapNote({ source: 'x', monthlyCost: 72 });
  for (const sentence of [
    doseComparison({ compound: 'Berberine', amount: 450, unit: 'mg', percent: -Math.round((1 - 450 / low) * 100), rangeLow: low, rangeHigh: berberine.recommendedRangeHighMg! }),
    withinRangeNote({ compound: 'Resveratrol', amount: 250, unit: 'mg', rangeLow: resveratrol.recommendedRangeLowMg!, rangeHigh: resveratrol.recommendedRangeHighMg! }),
    `${overlap.heading}. Together they cost you about $72 a month.`,
  ]) {
    assert.ok(constants.includes(sentence), `not on the home page: ${sentence}`);
  }
  assert.ok(overlap.body.includes('Together they cost you about $72 a month.'));
  assert.ok(overlap.body.endsWith("Our reviewed research includes no study of the two taken together, so we can't say whether taking both does more than taking one."));
  assert.ok(constants.includes(`at most ${EVIDENCE_CEILINGS.C_limited} out of 100`));
});

test('the methodology page gives the §4a tiers, word for word as §4 records them', () => {
  const page = read('frontend/src/app/methodology/page.tsx');
  const rules = read('Docs/CLAIMS_COMPLIANCE.md');
  for (const tier of ['A', 'B', 'C', 'D']) {
    const text = new RegExp(`\\b${tier}: '([^']+)'`).exec(page)?.[1];
    assert.ok(text && rules.includes(`**${tier}:** "${text}"`), `Tier ${tier}`);
  }
  const everywhere = page + read('frontend/src/lib/legal-content.ts') + constants + read('frontend/src/lib/faq.ts') + read('frontend/src/app/page.tsx');
  for (const withdrawn of [/multiple consistent cohort/, /or ≥ ?2 independent/, /animal studies with mechanistic/, /single small human study/, /multiple independent human RCTs/, /Every compound in our database/, /non-human research on this compound/, /Redundant spend/, /Stop \/ Keep \/ Start/]) {
    assert.doesNotMatch(everywhere, withdrawn);
  }
});

test('"last reviewed" is the day evidence was last signed off', () => {
  const days = [
    ...SEED_SOURCES.map((s) => s.reviewDate),
    ...EVIDENCE_PACKS.map((p) => p.signOff),
    ...EVIDENCE_UPDATES.map((u) => u.signOff),
  ].filter((d): d is Date => d != null);
  const latest = new Date(Math.max(...days.map(Number))).toISOString().slice(0, 10);
  assert.ok(constants.includes(`lastReviewed: '${latest}'`), `should be ${latest}`);
});
