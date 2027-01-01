// Loads one signed-off compound into the live database. Used by the db:add-* scripts.
//
// WHAT CHANGES WHEN IT RUNS: the compound stops being "Not yet reviewed" (§4e). It gets an Evidence
// Tier, a studied range and a place in the Spend Efficiency Index, so the score and waste figure of
// every stack that holds it with a usable dose will change. No other compound is touched.
//
// Everything is written in one transaction, so a compound is never half loaded. Ids are fixed: a
// second run inserts nothing and says so. Requires DATABASE_URL.
import { eq } from 'drizzle-orm';
import { assertSignedOff, type EvidencePack } from '../evidence-pack.js';
import { compounds, doseRecords, scoringParameters, sources } from '../schema.js';

async function load(pack: EvidencePack): Promise<void> {
  const signedOff = assertSignedOff(pack); // before the database is even opened
  const { db } = await import('../client.js');

  const added = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(compounds).where(eq(compounds.compoundId, pack.compoundId));
    if (!row) throw new Error(`No compound row for ${pack.name}. Run db:add-compounds first.`);

    const count = (r: unknown) => (r as { rowCount?: number }).rowCount ?? 0;
    const written = {
      sources: count(await tx.insert(sources).values(pack.sources).onConflictDoNothing()),
      doseRecords: count(await tx.insert(doseRecords).values(pack.doseRecords).onConflictDoNothing()),
      parameters: count(await tx.insert(scoringParameters).values(pack.parameters).onConflictDoNothing()),
    };

    // A result this script did not write would compete with the signed-off ones.
    const live = await tx.select().from(scoringParameters).where(eq(scoringParameters.compoundId, pack.compoundId));
    if (live.length !== pack.parameters.length) {
      throw new Error(`Expected ${pack.parameters.length} ${pack.name} results, found ${live.length}. Nothing was saved.`);
    }
    for (const p of live) {
      console.log(`  ${p.goalTag.padEnd(24)} ${p.evidenceTier}  ${p.recommendedRangeLowMg}-${p.recommendedRangeHighMg} mg  ${p.directionOfEvidence}`);
    }
    return written;
  });

  console.log(
    `${pack.name}, signed off ${signedOff.toISOString().slice(0, 10)}: added ${added.sources} sources, ` +
      `${added.doseRecords} dose records, ${added.parameters} results.`,
  );
}

export function runLoad(pack: EvidencePack): void {
  load(pack)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
