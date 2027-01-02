// Papers added to compounds that are already live: locked until the founder signs them off, and unable to
// move a tier, a direction or a range by accident.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVIDENCE_UPDATES, RANGE_ENDS } from './evidence-updates.js';
import { EVIDENCE_PACKS } from './evidence-packs.js';
import { NotSignedOffError } from './evidence-pack.js';
import { loadUpdate } from './load-evidence-update.js';
import { SEED_COMPOUND_IDS as C, SEED_DOSE_RECORDS, SEED_SCORING_PARAMETERS, SEED_SOURCES } from './seed-data.js';
import { deriveTier, type ContributingSource } from './derive-tier.js';
import { deriveDirection } from './derive-direction.js';
import { studiedDoses } from './studied-doses.js';
import { sourceLinks } from '../compliance/source-links.js';

const SOURCES = [...SEED_SOURCES, ...RANGE_ENDS.sources];
const RECORDS = [...SEED_DOSE_RECORDS, ...RANGE_ENDS.doseRecords];
const parameter = (compoundId: string, goalTag: string) => SEED_SCORING_PARAMETERS.find((p) => p.compoundId === compoundId && p.goalTag === goalTag)!;

test('an unsigned update is refused before a database is opened, and its marks follow the sign-off', async () => {
  for (const u of EVIDENCE_UPDATES) {
    await assert.rejects(loadUpdate({ ...u, signOff: null }), NotSignedOffError);
    for (const s of u.sources) {
      assert.equal(s.extractionStatus, u.signOff ? 'human_reviewed' : 'ai_extracted');
      assert.equal(s.reviewDate, u.signOff);
    }
  }
});

test('tier and direction stay what they are once the papers are added (§4a)', () => {
  for (const u of RANGE_ENDS.parameters) {
    const p = parameter(u.compoundId, u.goalTag);
    const inputs = [...p.contributingSourceIds, ...u.addSourceIds].map((id): ContributingSource => {
      const source = SOURCES.find((s) => s.sourceId === id)!;
      const dose = RECORDS.find((d) => d.sourceId === id && d.compoundId === u.compoundId)!;
      return { studyType: source.studyType, sampleSize: source.sampleSize ?? null, effectDirection: dose.effectDirection!, outcomeMeasured: dose.outcomeMeasured ?? null };
    });
    assert.equal(deriveTier(inputs, p.outcomeProximity!), p.evidenceTier, `${u.goalTag}: tier`);
    assert.equal(deriveDirection(inputs.map((i) => i.effectDirection)), p.directionOfEvidence, `${u.goalTag}: direction`);
  }
});

test('with these papers, every end of every range was given to people in a study on file', () => {
  const without: string[] = [];
  const withThem: string[] = [];
  for (const p of SEED_SCORING_PARAMETERS) {
    for (const [records, list] of [[SEED_DOSE_RECORDS, without], [RECORDS, withThem]] as const) {
      const span = studiedDoses(records.filter((r) => r.compoundId === p.compoundId))!;
      for (const mg of [p.recommendedRangeLowMg!, p.recommendedRangeHighMg!]) if (mg < span.lowMg || mg > span.highMg) list.push(`${p.goalTag} ${mg}`);
    }
  }
  assert.deepEqual(withThem, []);
  assert.deepEqual(without, ['healthy_aging 300', 'metabolic_health 500', 'healthy_aging 1500'], 'the gaps this update closes');
  // The fourth: 5000 mg of TMG was on file for homocysteine only, never for training.
  const training = RANGE_ENDS.parameters.find((p) => p.compoundId === C.tmg && p.goalTag === 'training_and_recovery')!;
  const trial = RANGE_ENDS.doseRecords.find((d) => d.sourceId === training.addSourceIds[0])!;
  assert.equal(trial.studiedDoseMaxMg, parameter(C.tmg, 'training_and_recovery').recommendedRangeHighMg);
});

test('no id or link is used twice, and every paper can be shown to a visitor', () => {
  const all = [...SEED_SOURCES, ...EVIDENCE_PACKS.flatMap((p) => p.sources), ...EVIDENCE_UPDATES.flatMap((u) => u.sources)];
  assert.equal(new Set(all.map((s) => s.sourceId)).size, all.length);
  assert.equal(new Set(all.map((s) => s.doiOrUrl)).size, all.length);
  const ids = RANGE_ENDS.sources.map((s) => s.sourceId!);
  const links = sourceLinks(ids, new Map(RANGE_ENDS.sources.map((s) => [s.sourceId!, s as never])));
  assert.equal(links.length, ids.length);
  for (const l of links) {
    assert.match(l.label, /et al\. .+ \d{4}/);
    assert.doesNotMatch(l.label, /diabet|supplementation|safety/i, 'papers are named without their title (§5)');
  }
});
