// A condition of the trials that a reader must know for the result to be fair, keyed by compound.
//
// Shown beside the finding, never behind a tap: "Keep" on creatine reads differently to someone who
// does not train. It states what the trials did. It is not a judgement about the reader, and it
// changes no score, waste figure or section. Each compound needs its own approved sentence (§9).
import { BATCH2_COMPOUND_IDS } from '../db/seed-data.js';
import { creatineTrainingNote, magnesiumContextNote } from './claim-templates.js';

const NOTES = new Map<string, () => string>([
  [BATCH2_COMPOUND_IDS.creatine, creatineTrainingNote],
  [BATCH2_COMPOUND_IDS.magnesium, magnesiumContextNote],
]);

export function studyContextNote(compoundId: string): string | null {
  return NOTES.get(compoundId)?.() ?? null;
}
