// Safety notes: shown at the top of the Preview, the report and the emailed copy (CLAIMS_COMPLIANCE §4i).
// A note repeats a published warning, or says a total is higher than anything in our studies. It is not a
// finding: it moves no score, grades nothing, and applies to compounds we have not reviewed as well.
//
// Every caution was read on the page it links to, on 2027-01-02. A new one needs a source and the
// founder's approval.
import { BATCH2_COMPOUND_IDS as B, SEED_COMPOUND_IDS } from '../db/seed-data.js';
import { aboveAllStudiesNote, CAUTIONS as TEXT, SAFETY_NOTES_HEADING, SAFETY_NOTES_INTRO } from './claim-templates.js';
import type { SourceLink } from './source-links.js';
import { limitNote } from './supplement-limits.js';

export interface SafetyNote {
  compound_id: string;
  compound: string;
  text: string;
  /** Null when the note rests on our own studies, which the finding below it lists. */
  source: SourceLink | null;
}

export interface SafetyNotes {
  heading: string;
  intro: string;
  items: SafetyNote[];
}

/** One compound in the stack, with everything taken of it added up. */
export interface Taken {
  compoundId: string;
  name: string;
  /** What could be counted. 0 when no dose was readable. */
  totalMg: number;
  /** Some product could not be counted, so the total is a minimum. */
  partial: boolean;
  /** The highest amount we can vouch for: our range or a study, whichever is higher. Null = not reviewed. */
  topMg: number | null;
}

const nccih = (topic: string, page: string): SourceLink => ({
  label: `National Center for Complementary and Integrative Health, ${topic}`,
  url: `https://www.nccih.nih.gov/health/${page}`,
});

export const CAUTIONS: ReadonlyMap<string, { text: string; source: SourceLink }> = new Map([
  [SEED_COMPOUND_IDS.berberine, { text: TEXT.berberine, source: nccih('berberine', 'in-the-news-berberine') }],
  [B.ashwagandha, { text: TEXT.ashwagandha, source: nccih('ashwagandha', 'ashwagandha') }],
  [B.curcumin, { text: TEXT.curcumin, source: nccih('turmeric', 'turmeric') }],
  [B.greenTeaExtract, { text: TEXT.greenTeaExtract, source: nccih('green tea', 'green-tea') }],
  [B.coq10, { text: TEXT.coq10, source: nccih('coenzyme Q10', 'coenzyme-q10') }],
  [B.melatonin, { text: TEXT.melatonin, source: nccih('melatonin', 'melatonin-what-you-need-to-know') }],
  [B.vitaminK2, { text: TEXT.vitaminK2, source: { label: 'Theuwissen E, et al. J Thromb Haemost. 2013;11(6):1085-1092', url: 'https://doi.org/10.1111/jth.12203' } }],
]);

/** Too much of something, by a published limit or by every study we have. Null when neither applies. */
function doseNote(t: Taken): SafetyNote | null {
  const limit = limitNote(t.compoundId, t.totalMg, t.partial);
  if (limit) return { compound_id: t.compoundId, compound: t.name, ...limit };
  if (t.topMg == null || t.totalMg <= t.topMg) return null;
  return {
    compound_id: t.compoundId,
    compound: t.name,
    text: aboveAllStudiesNote({ compound: t.name, totalMg: t.totalMg, atLeast: t.partial }),
    source: null,
  };
}

/** Doses first, then published cautions. `tooHigh` names the compounds with a dose note. */
export function safetyNotes(stack: readonly Taken[]): { notes: SafetyNotes | null; tooHigh: ReadonlySet<string> } {
  const doses = stack.map(doseNote).filter((n): n is SafetyNote => n != null);
  const cautions = stack.flatMap((t) => {
    const c = CAUTIONS.get(t.compoundId);
    return c ? [{ compound_id: t.compoundId, compound: t.name, ...c }] : [];
  });
  const items = [...doses, ...cautions];
  return {
    notes: items.length > 0 ? { heading: SAFETY_NOTES_HEADING, intro: SAFETY_NOTES_INTRO, items } : null,
    tooHigh: new Set(doses.map((d) => d.compound_id)),
  };
}
