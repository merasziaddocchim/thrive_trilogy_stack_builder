// npm run db:add-magnesium — refuses to run until the founder signs db/magnesium-evidence.ts off.
import { MAGNESIUM } from '../magnesium-evidence.js';
import { runLoad } from './load-evidence-pack.js';

runLoad(MAGNESIUM);
