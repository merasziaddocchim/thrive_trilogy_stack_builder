// =============================================================================
// CREATINE — loads its reviewed evidence into the live database. Prepared 2027-01-01.
//
// NOT RUN YET, and it refuses to run until the founder signs the evidence off: see the header of
// db/creatine-evidence.ts. Merging the code changes nothing a user sees. This script does.
//
// WHAT CHANGES WHEN IT RUNS: creatine stops being "Not yet reviewed" (§4e). It gets Evidence Tier B,
// a studied range and a place in the Spend Efficiency Index, so the score and waste figure of every
// stack that holds creatine with a dose will change. No other compound is touched.
//
// Everything is written in one transaction, so creatine is never half loaded. Ids are fixed: a second
// run inserts nothing and says so. Requires DATABASE_URL:   npm run db:add-creatine
// =============================================================================
import { eq } from 'drizzle-orm';
import {
  assertCreatineSignedOff,
  CREATINE_DOSE_RECORDS,
  CREATINE_SCORING_PARAMETERS,
  CREATINE_SOURCES,
} from '../creatine-evidence.js';
import { BATCH2_COMPOUND_IDS } from '../seed-data.js';
import { compounds, doseRecords, scoringParameters, sources } from '../schema.js';

const creatine = BATCH2_COMPOUND_IDS.creatine;

async function main() {
  const signedOff = assertCreatineSignedOff(); // before the database is even opened
  const { db } = await import('../client.js');

  const written = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(compounds).where(eq(compounds.compoundId, creatine));
    if (!row) throw new Error('Creatine is not in the compound registry. Run db:add-compounds first.');

    const count = (r: unknown) => (r as { rowCount?: number }).rowCount ?? 0;
    const added = {
      sources: count(await tx.insert(sources).values(CREATINE_SOURCES).onConflictDoNothing()),
      doseRecords: count(await tx.insert(doseRecords).values(CREATINE_DOSE_RECORDS).onConflictDoNothing()),
      parameters: count(await tx.insert(scoringParameters).values(CREATINE_SCORING_PARAMETERS).onConflictDoNothing()),
    };

    // Any creatine result this script did not write would compete with the signed-off ones.
    const live = await tx.select().from(scoringParameters).where(eq(scoringParameters.compoundId, creatine));
    if (live.length !== CREATINE_SCORING_PARAMETERS.length) {
      throw new Error(`Expected ${CREATINE_SCORING_PARAMETERS.length} creatine results, found ${live.length}. Nothing was saved.`);
    }
    for (const p of live) {
      console.log(`  ${p.goalTag.padEnd(24)} ${p.evidenceTier}  ${p.recommendedRangeLowMg}-${p.recommendedRangeHighMg} mg  ${p.directionOfEvidence}`);
    }
    return added;
  });

  console.log(
    `Creatine, signed off ${signedOff.toISOString().slice(0, 10)}: added ${written.sources} sources, ` +
      `${written.doseRecords} dose records, ${written.parameters} results.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
