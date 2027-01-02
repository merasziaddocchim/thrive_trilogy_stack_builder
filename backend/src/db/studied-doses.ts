// The lowest and highest dose that the studies we reviewed actually gave people.
//
// NOT the range we compare with. That one (scoring_parameters) is narrower and is our judgement of which
// doses the findings rest on. Until 2027-01-02 the app called it "the range used in human research", which
// our own records contradicted: NMN 1000 mg was "100% above" a range topping out at 500 mg, with a trial
// at 1200 mg in the same database, and half of its price was counted as waste.
//
// Derived from dose_records on every read and never typed in, so it cannot drift from the studies.

export interface StudiedDoses {
  lowMg: number;
  highMg: number;
}

export function studiedDoses(
  records: ReadonlyArray<{ studiedDoseMinMg?: number | null; studiedDoseMaxMg?: number | null }>,
): StudiedDoses | null {
  const known = records.flatMap((r) => [r.studiedDoseMinMg, r.studiedDoseMaxMg]).filter((mg): mg is number => mg != null && mg > 0);
  return known.length === 0 ? null : { lowMg: Math.min(...known), highMg: Math.max(...known) };
}
