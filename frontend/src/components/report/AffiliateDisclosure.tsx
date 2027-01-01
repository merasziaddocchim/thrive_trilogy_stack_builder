// Per-link affiliate disclosure (CLAIMS_COMPLIANCE §6 four-factor test; BRAND §7).
// EVERY affiliate link in the Start section carries its OWN adjacent disclosure, in the
// SAME body font and size as surrounding text — never once-per-page, never smaller.
// Approved wording (§6): "This is a paid link that supports this report."
export function AffiliateDisclosure() {
  return (
    <span className="text-sm text-muted"> This is a paid link that supports this report.</span>
  );
}

// Per-link disclosure for ROUNDUP ARTICLE links in the Start section (CLAIMS_COMPLIANCE §6
// extension: roundups and single-brand reviews carry the same endorsement risk as a direct
// affiliate link, so they get the same per-link, same-size, adjacent disclosure treatment).
//
// The wording is deliberately DIFFERENT from AffiliateDisclosure, because the affiliate one
// would be FALSE here: a link to our own article is not itself a paid link — nobody pays us
// for the click. What creates the endorsement risk is that the destination ranks products and
// is monetized. Saying "this is a paid link" about an unpaid link would be its own
// misrepresentation, so the disclosure states the two facts that are actually true and
// material: the article is ours, and it earns commission on the products it recommends.
// Approved wording recorded in CLAIMS_COMPLIANCE §6.
export function ContentLinkDisclosure() {
  return (
    <span className="text-sm text-muted">
      {' '}
      This is our own article, and it recommends products that can earn us a commission.
    </span>
  );
}

// Disclosure for links to our EDUCATIONAL articles (CLAIMS_COMPLIANCE §6, 2027-01-01). They were
// treated as plain citations and the report said they "recommend no product", but every one of
// them carries affiliate links. Not the roundup sentence: these explain a mechanism or a dose
// and link to products, rather than being written to recommend them.
// One sentence, two forms: beside a single link, and above the Related reading list.
// Founder-approved wording (2027-01-01), recorded in CLAIMS_COMPLIANCE §6. Do not reword.
export function ArticleDisclosure() {
  return (
    <span className="text-sm text-muted">
      {' '}
      This is our own article, and it includes links to products that can earn us a commission.
    </span>
  );
}

export const ARTICLE_LIST_DISCLOSURE =
  'These are our own articles, and they include links to products that can earn us a commission.';
