// How a paper is named to a user: authors, journal, year and pages, with a link to it.
//
// THE TITLE IS LEFT OUT ON PURPOSE, for every compound. Two of the berberine papers have titles about
// treating diabetes, and the same report lists berberine products for sale. Citing disease-use
// literature in a way that implies treatment is a disease claim (CLAIMS_COMPLIANCE §5). The full
// citation stays in the database, and the title is one click away at the paper itself.

export interface SourceLink {
  label: string;
  /** Null when no web address is stored: the paper is then named without a link. */
  url: string | null;
}

// "Authors. Title. Journal. 2021;372(6547):1224-1229." plus anything after it.
const PARTS = /^(.+?)\. .*[.?!] ([^.]+)\. (\d{4};[^\s]+?)\.?(?:\s|$)/;

export function sourceLabel(citation: string): string {
  const m = PARTS.exec(citation);
  // Not in the expected form: name the authors only, never the raw text, which would hold the title.
  return m ? `${m[1]}. ${m[2]}. ${m[3]}` : citation.split('. ')[0];
}

/** In the order the evidence lists them. An id with no stored paper is left out. */
export function sourceLinks(
  ids: readonly string[],
  stored: ReadonlyMap<string, { citation: string; doiOrUrl: string | null }>,
): SourceLink[] {
  return ids.flatMap((id) => {
    const s = stored.get(id);
    if (!s) return [];
    return [{ label: sourceLabel(s.citation), url: s.doiOrUrl?.startsWith('https://') ? s.doiOrUrl : null }];
  });
}
