// npm run db:add-creatine — refuses to run until the founder signs db/creatine-evidence.ts off.
import { CREATINE } from '../creatine-evidence.js';
import { runLoad } from './load-evidence-pack.js';

runLoad(CREATINE);
