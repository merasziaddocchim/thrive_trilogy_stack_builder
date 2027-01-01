// A prepared compound's evidence, and the lock that keeps it out of the app.
//
// Everything in seed-data.ts was checked by the founder against the primary papers, and the site says
// only human-reviewed records feed the score (CLAIMS_COMPLIANCE §7). A pack holds evidence that has
// been prepared and NOT yet checked. While `signOff` is null the seed skips it and its load script
// refuses to run, so the compound stays "Not yet reviewed" (§4e) everywhere.
import type { sources, doseRecords, scoringParameters } from './schema.js';

export interface EvidencePack {
  name: string;
  compoundId: string;
  /** The day the founder finished checking the papers. Null = not signed off. */
  signOff: Date | null;
  sources: (typeof sources.$inferInsert)[];
  doseRecords: (typeof doseRecords.$inferInsert)[];
  parameters: (typeof scoringParameters.$inferInsert)[];
}

export class NotSignedOffError extends Error {}

export function assertSignedOff(pack: EvidencePack): Date {
  if (pack.signOff == null) {
    throw new NotSignedOffError(
      `The ${pack.name} evidence has not been signed off by the founder, so it cannot be loaded. ` +
        `See the header of db/${pack.name}-evidence.ts.`,
    );
  }
  return pack.signOff;
}

/** The review fields of a source. They follow the sign-off, so the two can never disagree. */
export const reviewState = (signOff: Date | null) => ({
  extractionStatus: signOff ? ('human_reviewed' as const) : ('ai_extracted' as const),
  reviewDate: signOff,
});
