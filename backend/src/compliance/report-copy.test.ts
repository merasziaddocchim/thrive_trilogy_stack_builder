import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REPORT_DISCLAIMER,
  SAFETY_FLAG_COPY,
  SECTION_COPY,
  WASTE_NOT_ESTIMATED_COPY,
} from './report-copy.js';
import { SEED_SCORING_PARAMETERS } from '../db/seed-data.js';
import { CREATINE } from '../db/creatine-evidence.js';
import { MAGNESIUM } from '../db/magnesium-evidence.js';

/** Source text with line wrapping and escaped quotes removed, so JSX and strings compare. */
const read = (path: string) =>
  readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8').replace(/\\'/g, "'").replace(/\s+/g, ' ');

test('the emailed report uses the same words as the page', () => {
  const constants = read('frontend/src/lib/constants.ts');
  assert.ok(read('frontend/src/components/compliance/Disclaimer.tsx').includes(REPORT_DISCLAIMER));
  const flag = read('frontend/src/components/report/SafetyFlag.tsx');
  assert.ok(flag.includes(SAFETY_FLAG_COPY.heading));
  assert.ok(flag.includes(SAFETY_FLAG_COPY.body));
  for (const s of [...Object.values(SECTION_COPY), WASTE_NOT_ESTIMATED_COPY]) {
    assert.ok(constants.includes(s), `not in frontend/src/lib/constants.ts: ${s}`);
  }
});

test('Adjust and Keep describe the dose, never the evidence (§4a, §4d)', () => {
  const rules = read('Docs/CLAIMS_COMPLIANCE.md');
  const constants = read('frontend/src/lib/constants.ts');
  for (const name of ['Adjust', 'Keep'] as const) {
    const onPage = `${SECTION_COPY[name]} Open each item to see what the studies found.`;
    assert.ok(constants.includes(`${name}: '${onPage}'`), `page: ${name}`);
    assert.ok(rules.includes(`"${onPage}"`), `§4d: ${name}`);
    assert.doesNotMatch(onPage, /support|evidence|right|worth|need|should/i);
  }
});

test('"outside the range we compare with" is true of every Adjust row: no scored compound lacks a range', () => {
  // §4d also sends a compound WITHOUT a studied range to Adjust. If one is ever added, this fails and
  // the sentence above it needs new wording.
  for (const p of [...SEED_SCORING_PARAMETERS, ...CREATINE.parameters, ...MAGNESIUM.parameters]) {
    assert.ok(p.recommendedRangeLowMg! > 0 && p.recommendedRangeHighMg! > p.recommendedRangeLowMg!, `${p.compoundId}|${p.goalTag}`);
  }
});

test('the disclaimer is the one CLAIMS_COMPLIANCE §5 owns', () => {
  assert.ok(read('Docs/CLAIMS_COMPLIANCE.md').includes(REPORT_DISCLAIMER));
});
