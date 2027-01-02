// Applies one signed-off update to the live database (evidence-updates.ts). Used by load-evidence.ts on
// every deploy and by seed.ts. One transaction; running it again changes nothing and says so.
import { and, eq } from 'drizzle-orm';
import { NotSignedOffError } from './evidence-pack.js';
import type { EvidenceUpdate } from './evidence-updates.js';
import { doseRecords, scoringParameters, sources } from './schema.js';

export async function loadUpdate(update: EvidenceUpdate): Promise<void> {
  const signedOff = update.signOff;
  if (signedOff == null) throw new NotSignedOffError(`The ${update.name} update has not been signed off by the founder, so it cannot be loaded.`);
  const { db } = await import('./client.js'); // only once it is known to be allowed

  const changed = await db.transaction(async (tx) => {
    const count = (r: unknown) => (r as { rowCount?: number }).rowCount ?? 0;
    let n = 0;
    if (update.sources.length) n += count(await tx.insert(sources).values(update.sources).onConflictDoNothing());
    if (update.doseRecords.length) n += count(await tx.insert(doseRecords).values(update.doseRecords).onConflictDoNothing());

    for (const p of update.parameters) {
      const where = and(eq(scoringParameters.compoundId, p.compoundId), eq(scoringParameters.goalTag, p.goalTag));
      const live = await tx.select().from(scoringParameters).where(where);
      if (live.length !== 1) throw new Error(`Expected one ${p.goalTag} result for ${p.compoundId}, found ${live.length}. Nothing was saved.`);
      const ids = [...new Set([...live[0].contributingSourceIds, ...p.addSourceIds])];
      const rationale = p.rationale ?? live[0].evidenceTierRationale;
      if (ids.length === live[0].contributingSourceIds.length && rationale === live[0].evidenceTierRationale) continue;
      n += count(
        await tx
          .update(scoringParameters)
          .set({ contributingSourceIds: ids, evidenceTierRationale: rationale, lastReviewedDate: signedOff })
          .where(where),
      );
    }
    for (const s of update.sampleSizes) {
      const [live] = await tx.select().from(sources).where(eq(sources.sourceId, s.sourceId));
      if (live && live.sampleSize !== s.sampleSize) {
        n += count(await tx.update(sources).set({ sampleSize: s.sampleSize }).where(eq(sources.sourceId, s.sourceId)));
      }
    }
    return n;
  });
  console.log(`${update.name}, signed off ${signedOff.toISOString().slice(0, 10)}: ${changed} rows added or changed.`);
}
