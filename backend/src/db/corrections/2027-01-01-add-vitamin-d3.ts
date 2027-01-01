// npm run db:add-vitamin-d3 — refuses to run until the founder signs db/vitamin-d3-evidence.ts off.
import { VITAMIN_D3 } from '../vitamin-d3-evidence.js';
import { runLoad } from './load-evidence-pack.js';

runLoad(VITAMIN_D3);
