// Creatine: locked until the founder signs it off, and correct by his own rules when he does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertCreatineSignedOff,
  CREATINE_DOSE_RECORDS,
  CREATINE_SCORING_PARAMETERS,
  CREATINE_SIGN_OFF,
  CREATINE_SOURCES,
  NotSignedOffError,
} from './creatine-evidence.js';
import { BATCH2_COMPOUND_IDS, SEED_COMPOUND_IDS, SEED_SCORING_PARAMETERS, SEED_SOURCES } from './seed-data.js';
import { deriveTier, type ContributingSource } from './derive-tier.js';
import { deriveDirection } from './derive-direction.js';
import { selectParameter } from './goals.js';
import { shortCitation } from '../api/services/repository.js';
import { renderReportEmail } from '../api/services/report-email.js';
import { creatineTrainingNote } from '../compliance/claim-templates.js';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence } from '../api/services/assessment-service.js';

const creatine = BATCH2_COMPOUND_IDS.creatine;

// ---- the lock --------------------------------------------------------------------------------
test('nothing unsigned can be loaded: not by the script, not by the seed', () => {
  assert.throws(() => assertCreatineSignedOff(null), NotSignedOffError);
  assert.equal(SEED_SCORING_PARAMETERS.some((p) => p.compoundId === creatine), false);

  // The two must move together: a signed-off date with records still marked AI-extracted (or the
  // reverse) would make "only human-reviewed records feed the score" false.
  for (const s of CREATINE_SOURCES) {
    assert.equal(s.extractionStatus, CREATINE_SIGN_OFF ? 'human_reviewed' : 'ai_extracted');
    assert.equal(s.reviewDate, CREATINE_SIGN_OFF);
  }
});

test('the real script refuses to run before sign-off, without opening a database', { skip: CREATINE_SIGN_OFF != null }, () => {
  const script = fileURLToPath(new URL('./corrections/2027-01-01-add-creatine.ts', import.meta.url));
  const env = { ...process.env, DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none' };
  assert.throws(
    () => execFileSync(process.execPath, ['--import', 'tsx', script], { env, stdio: 'pipe' }),
    (err: { status: number; stderr: Buffer }) => err.status === 1 && /has not been signed off/.test(String(err.stderr)),
  );
});

// ---- the evidence ---------------------------------------------------------------------------
test('ids are unique and do not collide with the first five compounds', () => {
  const ids = [...SEED_SOURCES, ...CREATINE_SOURCES].map((s) => s.sourceId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(CREATINE_DOSE_RECORDS.map((d) => d.doseRecordId)).size, CREATINE_DOSE_RECORDS.length);
});

test('tier and direction are what the §4a rules yield, and every source is used', () => {
  const used = new Set<string>();
  for (const p of CREATINE_SCORING_PARAMETERS) {
    const inputs = p.contributingSourceIds.map((id): ContributingSource => {
      used.add(id);
      const source = CREATINE_SOURCES.find((s) => s.sourceId === id);
      const dose = CREATINE_DOSE_RECORDS.find((d) => d.sourceId === id);
      assert.ok(source && dose?.effectDirection, `missing record for ${id}`);
      return {
        studyType: source.studyType,
        sampleSize: source.sampleSize ?? null,
        effectDirection: dose.effectDirection,
        outcomeMeasured: dose.outcomeMeasured ?? null,
      };
    });
    assert.equal(p.evidenceTier, deriveTier(inputs, p.outcomeProximity!));
    assert.equal(p.directionOfEvidence, deriveDirection(inputs.map((i) => i.effectDirection)));
  }
  assert.equal(used.size, CREATINE_SOURCES.length);
  assert.deepEqual(CREATINE_SCORING_PARAMETERS.map((p) => p.directionOfEvidence), ['positive', 'mixed']);
});

test('the rationales name no other tier, and say "mixed" where the findings are (§4a)', () => {
  for (const p of CREATINE_SCORING_PARAMETERS) {
    assert.doesNotMatch(p.evidenceTierRationale!, /\b(strong|limited|preliminary|proven|best)\b/i);
    if (p.directionOfEvidence === 'mixed') assert.match(p.evidenceTierRationale!, /mixed/i);
  }
});

test('the three approved texts are word for word the ones in CLAIMS_COMPLIANCE §9', () => {
  const rules = readFileSync(new URL('../../../Docs/CLAIMS_COMPLIANCE.md', import.meta.url), 'utf8');
  for (const text of [creatineTrainingNote(), ...CREATINE_SCORING_PARAMETERS.map((p) => p.evidenceTierRationale!)]) {
    assert.ok(rules.includes(`"${text}"`), `not in §9: ${text}`);
  }
});

// ---- what a user would see, through the real report builder ----------------------------------
const provider: EvidenceProvider = {
  async resolve(ids, goalTag) {
    const out = new Map<string, ResolvedEvidence>();
    for (const [id, name, params, cited] of [
      [creatine, 'Creatine', CREATINE_SCORING_PARAMETERS, CREATINE_SOURCES],
      [SEED_COMPOUND_IDS.berberine, 'Berberine', SEED_SCORING_PARAMETERS, SEED_SOURCES],
    ] as const) {
      const p = selectParameter(params.filter((x) => x.compoundId === id), goalTag);
      if (!p || !ids.includes(id)) continue;
      out.set(id, {
        canonicalName: name, goalTag: p.goalTag, directionOfEvidence: p.directionOfEvidence ?? null,
        rangeLowMg: p.recommendedRangeLowMg ?? null, rangeHighMg: p.recommendedRangeHighMg ?? null,
        bioavailabilityAdjustmentFactor: 1, evidenceTier: p.evidenceTier, contributingSourceIds: p.contributingSourceIds,
        tierRationale: p.evidenceTierRationale!, lastReviewed: '2027-01-01', reviewerName: 'Ziad Meras',
        sourceShortName: shortCitation(cited.find((s) => s.sourceId === p.contributingSourceIds[0])!.citation),
      });
    }
    return out;
  },
  async unreviewed() { return []; },
  async interactions() { return []; },
};
const item = (compoundId: string, labelDoseMg: number) =>
  ({ compoundId, labelDoseMg, deliveryFormat: 'powder' as const, pricePaid: 20 });
const run = (goalTag: string, ...stackItems: ReturnType<typeof item>[]) => assembleAssessment({ goalTag, stackItems }, provider);

test('the training sentence is on every creatine result: Preview, report and email', async () => {
  const note = creatineTrainingNote();
  // 3-10 g is the approved range. 10 g must read as inside it: a listed 2-year trial averaged that.
  for (const [dose, section] of [[3000, 'keep'], [10000, 'keep'], [2000, 'adjust'], [20000, 'adjust']] as const) {
    const { preview, report } = await run('training_and_recovery', item(creatine, dose));
    assert.equal(report[section].length, 1, `${dose} mg should be in ${section}`);
    assert.equal(report[section][0].study_context_note, note);
    assert.equal(preview.dose_comparisons[0].study_context_note, note);
    assert.ok(renderReportEmail(report, 'https://x.test').text.includes(note));
  }
});

test('no other compound carries it', async () => {
  const { preview, report } = await run('metabolic_health', item(SEED_COMPOUND_IDS.berberine, 1000));
  assert.equal(report.keep[0].study_context_note, null);
  assert.equal(preview.dose_comparisons[0].study_context_note, null);
  assert.doesNotMatch(renderReportEmail(report, 'https://x.test').text, /resistance training/);
});

test('each goal gets its own result, and another goal is disclosed as a mismatch', async () => {
  const rowFor = async (goal: string) => (await run(goal, item(creatine, 5000))).report.keep[0];
  assert.match((await rowFor('healthy_aging')).tier_rationale, /^Findings are mixed/);
  assert.match((await rowFor('training_and_recovery')).tier_rationale, /^Three meta-analyses/);
  assert.match((await rowFor('sleep_quality')).outcome_mismatch_note!, /no evidence for Creatine on sleep quality/);
});
