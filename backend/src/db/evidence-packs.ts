// Every compound whose evidence was prepared as a pack (evidence-pack.ts). Add a new one here: the
// seed, the load command and the tests all read this list.
import type { EvidencePack } from './evidence-pack.js';
import { CREATINE } from './creatine-evidence.js';
import { MAGNESIUM } from './magnesium-evidence.js';
import { VITAMIN_D3 } from './vitamin-d3-evidence.js';

export const EVIDENCE_PACKS: readonly EvidencePack[] = [CREATINE, MAGNESIUM, VITAMIN_D3];
