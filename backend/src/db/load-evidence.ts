// npm run db:load-evidence — puts every signed-off compound into the live database.
//
// RUNS ON EVERY DEPLOY, from Render's Build Command (STATUS.md §4), which calls it by its first name,
// db:add-magnesium. So a compound goes live when the change that signs it off is MERGED. Compounds
// that are not signed off are skipped and named in the log. If anything fails, this exits with an
// error, the deploy stops, and the version already online stays.
//
// To withdraw a compound, set its sign-off back to null first. Otherwise the next deploy adds back
// whatever was deleted.
import { EVIDENCE_PACKS } from './evidence-packs.js';
import { EVIDENCE_UPDATES } from './evidence-updates.js';
import { loadPack } from './load-evidence-pack.js';
import { loadUpdate } from './load-evidence-update.js';

async function main(): Promise<void> {
  for (const pack of EVIDENCE_PACKS) {
    if (pack.signOff == null) console.log(`${pack.name}: not signed off, skipped.`);
    else await loadPack(pack);
  }
  for (const update of EVIDENCE_UPDATES) {
    if (update.signOff == null) console.log(`${update.name}: not signed off, skipped.`);
    else await loadUpdate(update);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message || err : err);
    process.exit(1);
  });
