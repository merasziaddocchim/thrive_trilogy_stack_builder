// Every prepared compound: locked until the founder signs it off, and right by the founder's own rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { assertSignedOff, NotSignedOffError } from './evidence-pack.js';
import { EVIDENCE_PACKS as PACKS } from './evidence-packs.js';
import { loadPack } from './load-evidence-pack.js';
import { SEED_DOSE_RECORDS, SEED_SCORING_PARAMETERS, SEED_SOURCES } from './seed-data.js';
import { deriveTier, type ContributingSource } from './derive-tier.js';
import { deriveDirection } from './derive-direction.js';
import { sourceLinks } from '../compliance/source-links.js';
import { studyContextNote } from '../compliance/study-context.js';

test('nothing unsigned can be loaded, and the review marks follow the sign-off', () => {
  for (const pack of PACKS) {
    assert.throws(() => assertSignedOff({ ...pack, signOff: null }), NotSignedOffError);
    assert.equal(SEED_SCORING_PARAMETERS.some((p) => p.compoundId === pack.compoundId), false);
    for (const s of pack.sources) {
      assert.equal(s.extractionStatus, pack.signOff ? 'human_reviewed' : 'ai_extracted');
      assert.equal(s.reviewDate, pack.signOff);
    }
    for (const p of pack.parameters) assert.equal(p.lastReviewedDate, pack.signOff);
  }
});

test('the loader refuses an unsigned compound before it opens a database', async () => {
  // No DATABASE_URL is needed: reaching the client would fail with a different error.
  for (const pack of PACKS) await assert.rejects(loadPack({ ...pack, signOff: null }), NotSignedOffError);
});

test('a load that fails stops the deploy', async () => {
  const script = fileURLToPath(new URL('./load-evidence.ts', import.meta.url));
  const env = { ...process.env, DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none' };
  await assert.rejects(
    promisify(execFile)(process.execPath, ['--import', 'tsx', script], { env, timeout: 30_000 }),
    (err: { code: number; stderr: string }) => err.code === 1 && err.stderr.trim().length > 0,
  );
});

test('the command in Render\'s Build Command still exists and loads every compound', () => {
  // Render runs `yarn db:add-magnesium` on every deploy. Removing that name stops every deploy.
  const { scripts } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  for (const name of ['db:add-magnesium', 'db:load-evidence']) assert.equal(scripts[name], 'tsx src/db/load-evidence.ts');
});

test('no id is used twice, across the first five compounds and every pack', () => {
  const unique = (ids: unknown[]) => assert.equal(new Set(ids).size, ids.length);
  unique([...SEED_SOURCES, ...PACKS.flatMap((p) => p.sources)].map((s) => s.sourceId));
  unique([...SEED_SOURCES, ...PACKS.flatMap((p) => p.sources)].map((s) => s.doiOrUrl));
  unique(PACKS.flatMap((p) => p.doseRecords).map((d) => d.doseRecordId));
  unique(PACKS.flatMap((p) => p.parameters).map((p) => p.scoringParameterId));
  assert.ok(SEED_DOSE_RECORDS.length > 0);
});

test('tier and direction are what the §4a rules yield, and every paper is used', () => {
  for (const pack of PACKS) {
    const used = new Set<string>();
    for (const p of pack.parameters) {
      const inputs = p.contributingSourceIds.map((id): ContributingSource => {
        used.add(id);
        const source = pack.sources.find((s) => s.sourceId === id);
        const dose = pack.doseRecords.find((d) => d.sourceId === id);
        assert.ok(source && dose?.effectDirection && dose.compoundId === pack.compoundId, `missing record for ${id}`);
        return {
          studyType: source.studyType,
          sampleSize: source.sampleSize ?? null,
          effectDirection: dose.effectDirection,
          outcomeMeasured: dose.outcomeMeasured ?? null,
        };
      });
      assert.equal(p.evidenceTier, deriveTier(inputs, p.outcomeProximity!), `${pack.name}|${p.goalTag}`);
      assert.equal(p.directionOfEvidence, deriveDirection(inputs.map((i) => i.effectDirection)), `${pack.name}|${p.goalTag}`);
    }
    assert.equal(used.size, pack.sources.length);
  }
});

test('rationales name no other tier, say "mixed" where findings are, and are recorded in §9', () => {
  const rules = readFileSync(new URL('../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  for (const pack of PACKS) {
    for (const p of pack.parameters) {
      assert.doesNotMatch(p.evidenceTierRationale!, /\b(strong|limited|preliminary|proven|best)\b/i);
      // §5: no disease by name, and no claim that a marker was lowered in people who have one.
      assert.doesNotMatch(p.evidenceTierRationale!, /diabet|hypertens|disease|treat|lower(s|ed)? blood/i);
      if (p.directionOfEvidence === 'mixed') assert.match(p.evidenceTierRationale!, /^Findings are mixed/);
      assert.ok(rules.includes(`"${p.evidenceTierRationale}"`), `not in §9: ${pack.name}|${p.goalTag}`);
    }
    const note = studyContextNote(pack.compoundId);
    if (note) assert.ok(rules.includes(`"${note}"`), `context note not in §9: ${pack.name}`);
  }
});

test('every paper can be named and linked for the reader', () => {
  for (const pack of PACKS) {
    const stored = new Map(pack.sources.map((s) => [s.sourceId!, { citation: s.citation, doiOrUrl: s.doiOrUrl ?? null }]));
    for (const link of sourceLinks(pack.sources.map((s) => s.sourceId!), stored)) {
      assert.match(link.label, /^[A-Z][A-Za-zé]+ [A-Z]{1,3}, et al\. [A-Z][A-Za-z ]+\. \d{4};\S+\d$/);
      assert.match(link.url!, /^https:\/\/doi\.org\//);
    }
  }
});
