// The papers as users see them: each one named, linked, and never by its title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceLabel, sourceLinks } from './source-links.js';
import { SEED_SCORING_PARAMETERS, SEED_SOURCES } from '../db/seed-data.js';
import { CREATINE_SCORING_PARAMETERS, CREATINE_SOURCES } from '../db/creatine-evidence.js';

const ALL = [...SEED_SOURCES, ...CREATINE_SOURCES];
const stored = new Map(ALL.map((s) => [s.sourceId!, { citation: s.citation, doiOrUrl: s.doiOrUrl ?? null }]));

test('every paper is named by authors, journal, year and pages, with a secure link', () => {
  for (const s of ALL) {
    const [link] = sourceLinks([s.sourceId!], stored);
    assert.match(link.label, /^[A-Z][A-Za-z]+ [A-Z]{1,3}(, et al)?\. [A-Z][A-Za-z ]+\. \d{4};\S+\d$/, `odd label: ${link.label}`);
    assert.equal(link.url, s.doiOrUrl);
    assert.match(link.url!, /^https:\/\/(doi\.org|pubmed\.ncbi\.nlm\.nih\.gov|pmc\.ncbi\.nlm\.nih\.gov)\//);
  }
});

test('no title reaches the reader, so no disease does either (§5)', () => {
  assert.ok(ALL.some((s) => /treatment of type 2 diabetes/.test(s.citation)), 'the case this guards against is gone');
  for (const s of ALL) {
    const title = s.citation.split('. ')[1];
    assert.ok(!sourceLabel(s.citation).includes(title.slice(0, 20)), s.citation);
    assert.doesNotMatch(sourceLabel(s.citation), /diabet|treatment|disease|hypertension|obes/i);
  }
  assert.equal(sourceLabel('Smith A, et al. Curing diabetes, in an unexpected format'), 'Smith A, et al');
});

test('the order of the evidence is kept, and nothing is invented for a missing or unsafe record', () => {
  const papers = new Map([
    ['a', { citation: 'Aa B. T. J One. 2020;1:2.', doiOrUrl: 'javascript:alert(1)' }],
    ['b', { citation: 'Bb C. T. J Two. 2021;3:4.', doiOrUrl: null }],
  ]);
  assert.deepEqual(sourceLinks(['b', 'gone', 'a'], papers), [
    { label: 'Bb C. J Two. 2021;3:4', url: null },
    { label: 'Aa B. J One. 2020;1:2', url: null },
  ]);
  for (const p of [...SEED_SCORING_PARAMETERS, ...CREATINE_SCORING_PARAMETERS]) {
    assert.equal(sourceLinks(p.contributingSourceIds, stored).length, p.contributingSourceIds.length);
  }
});

test('the report page shows the papers, not internal codes or a page that does not exist', () => {
  const row = readFileSync(new URL('../../../frontend/src/components/report/StopKeepStart.tsx', import.meta.url), 'utf8');
  const list = readFileSync(new URL('../../../frontend/src/components/report/SourceList.tsx', import.meta.url), 'utf8');
  for (const file of [row, list]) assert.doesNotMatch(file, /source_ids|source registry/);
  assert.match(row, /<SourceList sources=/);
  assert.match(list, /sources\.map/);
});
