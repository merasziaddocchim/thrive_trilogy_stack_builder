import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REPORT_DISCLAIMER,
  SAFETY_FLAG_COPY,
  SECTION_COPY,
  WASTE_NOT_ESTIMATED_COPY,
} from './report-copy.js';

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

test('the disclaimer is the one CLAIMS_COMPLIANCE §5 owns', () => {
  assert.ok(read('Docs/CLAIMS_COMPLIANCE.md').includes(REPORT_DISCLAIMER));
});
