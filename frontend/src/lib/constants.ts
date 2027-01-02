import type { EvidenceTier } from './types';

// =============================================================================
// SINGLE SOURCE OF TRUTH for the evidence-tier ceilings.
//
// CONFIRMED/locked 2026-07-12 (TECH_DOCS §2/§8, STATUS §9). These four numbers must
// NOT be hard-coded anywhere else in the UI — reference this object so any future
// change is a one-line edit here. The batch-1 evidence these ceilings apply to is
// founder-reviewed as of 2026-07-20 (PR #12), so UI copy no longer calls them provisional.
// =============================================================================
export const EVIDENCE_TIER_CEILINGS: Record<EvidenceTier, number> = {
  A: 100,
  B: 80,
  C: 60,
  D: 40,
};

// Public-facing, locked product terminology (BRAND_GUIDELINES §3). Referenced instead
// of inline string literals so a term change is a one-line edit.
export const TERMS = {
  sei: 'Spend Efficiency Index',
  seiShort: 'SEI',
  report: 'Stack Report',
  preview: 'Preview',
  annualWaste: 'Estimated Annual Waste',
  cta: 'Begin Stack Audit',
} as const;

// Per-tier display metadata. `phrasingCeiling` documents the CLAIMS_COMPLIANCE §4
// language limit so copy authors can't overclaim above a tier.
export const TIER_META: Record<
  EvidenceTier,
  { label: string; short: string }
> = {
  A: {
    label: 'Strong',
    short: 'A',
  },
  B: {
    label: 'Moderate',
    short: 'B',
  },
  C: {
    label: 'Limited',
    short: 'C',
  },
  D: {
    label: 'Preliminary',
    short: 'D',
  },
};

// The audit journey steps. The neutral, non-clinical progress label is prompt §9's
// required string: "Stack → Confirm → Priority → Spend → Safety → Preview". Routine was
// removed on 2027-01-02: nothing used the answers.
export const JOURNEY_STEPS = [
  'Stack',
  'Confirm',
  'Priority',
  'Spend',
  'Safety',
  'Preview',
] as const;
export type JourneyStep = (typeof JOURNEY_STEPS)[number];

// The 12 legal/utility routes required by CLAIMS_COMPLIANCE §5a (+ Methodology, which
// is a product page per TECH_DOCS §7 and is listed separately in the footer).
export const LEGAL_PAGES: Array<{ slug: string; title: string }> = [
  { slug: 'about', title: 'About' },
  { slug: 'affiliate-disclosure', title: 'Affiliate Disclosure' },
  { slug: 'contact', title: 'Contact' },
  { slug: 'cookie-policy', title: 'Cookie Policy' },
  { slug: 'disclaimer', title: 'Disclaimer' },
  { slug: 'dmca-policy', title: 'DMCA Policy' },
  { slug: 'do-not-sell', title: 'Do Not Sell or Share My Info' },
  { slug: 'faq', title: 'FAQ' },
  { slug: 'how-we-review', title: 'How We Review' },
  { slug: 'privacy-policy', title: 'Privacy Policy' },
  { slug: 'terms', title: 'Terms & Conditions' },
  { slug: 'reviews', title: 'Reviews' },
];

/**
 * Published contact addresses. Defined once so the two cannot drift apart.
 * Their purposes are fixed by CLAIMS_COMPLIANCE section 5b item 5a — do not
 * repurpose either without amending that item first.
 * merasziad@thrivetrilogy.com is deliberately absent and must not be
 * published on any page.
 */
export const CONTACT_EMAIL = 'support@thrivetrilogy.com';
export const LEGAL_EMAIL = 'legal@thrivetrilogy.com';

// Author / reviewer identity (E-E-A-T; BRAND_GUIDELINES §9, CLAIMS_COMPLIANCE §2).
// `lastReviewed` is the fallback / non-report review date shown on the methodology, homepage,
// legal, and SEO-schema surfaces; keep it in step with the latest evidence review (batch-1
// review completed 2026-07-20, PR #12). The Report page does NOT depend on this constant — it
// derives its "Last reviewed" date from the live report's per-compound review dates (the DB
// `last_reviewed_date` PR #12 set), so that footer can never go stale on its own.
//
// `legalLastReviewed` is a SEPARATE date for the legal/utility pages only
// (`app/(legal)/[slug]/page.tsx`). Those pages state operational facts about what the app does
// — analytics, cookies, retention — and several of them say "as of the last-reviewed date
// below", which is only true if this date is at or after the most recent change to those facts.
// Moved to 2027-01-01 with the email rewrite (CLAIMS_COMPLIANCE §5b item 4).
//
// It is NOT an evidence-review date. Do NOT use it on the homepage, methodology page, Report,
// or SEO schema — those are evidence surfaces and must keep `lastReviewed`. Using this constant
// on one of them would claim an evidence review that never happened.
export const REVIEWER = {
  name: 'Ziad Meras',
  credential: 'M.Sc. Organic Chemistry',
  lastReviewed: '2027-01-01',
  legalLastReviewed: '2027-01-02',
} as const;

// Single source of truth for the plain-language description of AI's role, reused on the Report
// footer, methodology, and homepage so these copies can't drift apart. Must stay accurate per
// CLAIMS_COMPLIANCE §7 (no AI overclaim) and consistent with the Disclaimer page's "How AI is
// and is not involved" copy: the scoring/dosing math is deterministic; AI is used only for
// database extraction, which a credentialed reviewer then verifies; free-text intake is
// deterministic text-matching, not AI.
export const AI_ROLE_NOTE =
  'Your report is calculated by deterministic scoring software against our reviewed research ' +
  'database — it is not written by an AI language model. That database is built by extracting ' +
  'study data from primary sources with AI, then verifying it against those sources by a ' +
  'credentialed reviewer; your free-text entry is matched to compounds by deterministic ' +
  'text-matching, and you confirm those matches before anything is scored. This is not a ' +
  'substitute for professional medical advice.';

// Single source of truth for how free-text intake is processed, rendered on the Confirm
// screen. Deliberately NOT the same text as AI_ROLE_NOTE above: that one describes the whole
// pipeline, this one describes intake ONLY — at the point the user confirms matches, neither
// scoring nor database extraction has happened yet, so the fuller note would be less accurate
// there. Wording is originated by CLAIMS_COMPLIANCE §7 (second approved disclosure) and this
// constant must match it character-for-character, not the reverse. Consolidated 2026-07-29
// from a hardcoded string in ConfirmStep.tsx.
export const INTAKE_METHOD_NOTE =
  'We read your free-text entry and match it to compounds using automated text-matching (not an AI model). ' +
  'You\'re confirming those matches now, before anything is scored.';

// =============================================================================
// APPROVED COPY — Confirm screen and Preview card (CLAIMS_COMPLIANCE §4b).
//
// Founder-authored, inserted verbatim. These are the sentences that replace two defects the
// live 2026-07-31 session exposed:
//   • a recognized compound with no dose was badged "Low confidence — please check", which
//     said the MATCH was doubtful when only the dose was missing;
//   • the Preview asked for monthly spend when the missing input was a dose.
// Do not reword, shorten, or re-punctuate. Copy is originated by the founder, recorded in
// CLAIMS_COMPLIANCE, and referenced here — never the other way round.
// =============================================================================

/** Shown wherever a bare number was resolved through the compound's stored default unit.
 *  §4b: an inferred unit that is not shown to the user must not be scored. */
export function unitInferredNote(raw: string, unit: string): string {
  return 'Read "{raw}" as {unit} — edit if that\'s wrong.'
    .replace('{raw}', raw)
    .replace('{unit}', unit);
}

/** Neutral badge + body for a recognized compound awaiting a dose. NOT warning-styled: the
 *  match is not in doubt, only the dose. */
export const CONFIRM_NO_DOSE_BADGE = 'Add a dose';
export const CONFIRM_NO_DOSE_BODY =
  'No dose entered. We can still show your evidence tier, but not whether your dose is in range.';

/**
 * Every dose on this screen is what the person takes in a DAY, worked out from what they typed: "500 mg
 * 3 times a day" shows as 1500 mg per day. Founder-approved 2027-01-02. Do not reword.
 */
export const perDay = (dose: string) => `${dose} per day`;
export const DOSE_FIELD_LABEL = 'Dose per day';
/** A number was typed, but it can be read in two ways ("250-500 mg", "500 mg, 2 capsules"). */
export const CONFIRM_DOSE_UNCLEAR =
  "We couldn't tell your daily dose from this. Use the pencil to enter it, or this item won't be scored.";

/** An uncertain match is asked about, and left out of the score until it is answered. */
export const matchQuestion = (typed: string, name: string) => `You typed “${typed}”. Is that ${name}?`;
export const MATCH_YES = 'Yes, that’s it';
export const MATCH_NO = 'No, it’s something else';
export const MATCH_OPEN = 'We’re not sure what one or more items are. Answer the question to have them scored, or continue again to leave them out.';

/** Badge for a match that genuinely is uncertain — the only case that keeps warning styling. */
export const CONFIRM_UNCERTAIN_BADGE = 'Not sure about this match';

/** Preview State B, doses missing but spend present. */
export const PREVIEW_DOSES_MISSING_HEADING =
  'Add a dose to unlock your Spend Efficiency Index and Estimated Annual Waste';
export const PREVIEW_DOSES_MISSING_BODY =
  'We recognized your compounds and their evidence tiers above. To turn that into a score and a dollar figure, we need a dose for each item — with a unit, like 500 mg.';
export const PREVIEW_DOSES_MISSING_BUTTON = 'Add doses';

/** The most text the backend reads in one go (backend/src/shared/input-limits.ts). */
export const MAX_STACK_CHARS = 5000;
/** The largest dose the backend accepts. Past it, the number is a typing mistake. */
export const MAX_DOSE_AMOUNT = 10_000_000;

/**
 * Confirm screen: what a magnesium dose counts (CLAIMS_COMPLIANCE §4g). Founder-approved 2027-01-01; a
 * test checks that it matches §4g word for word.
 * Shown only once magnesium has reviewed evidence, so nobody sees it before then.
 */
export const elementalQuestion = (dose: string) => `Is ${dose} the magnesium itself?`;
export const elementalUsed = (mg: number) => `We’ll use ${mg} mg of magnesium.`;
export const ELEMENTAL_HELP =
  'Studies count only the magnesium, not the whole compound, such as magnesium glycinate. On the label, look for the “Magnesium” line in the Supplement Facts box.';
export const ELEMENTAL_ANSWERS = {
  elemental: 'Yes, it’s the magnesium itself',
  compound: 'No, it’s the whole compound',
  unsure: 'I’m not sure',
} as const;
export const ELEMENTAL_AMOUNT_LABEL = 'Magnesium you take a day, in mg, from that line';
export const ELEMENTAL_SKIP = 'No label nearby? Leave this empty. We’ll leave magnesium out of your score.';
export const ELEMENTAL_OPEN =
  'One question about your magnesium is still open. Answer it to have it scored, or continue again to leave it out.';

/** Confirm screen: a corrected name could not be looked up. Interface copy, not a claim. */
export const CONFIRM_LOOKUP_FAILED =
  'We couldn\'t look up the name you changed. If you continue, that item is left out of your score.';

/**
 * Home page: example findings. They must be what the app would really say: a test builds each one from
 * the backend's own sentences and evidence, and fails if they differ. The old ones showed NMN at a tier
 * and range it does not have, and called a shared pathway "redundant spend", which §9 forbids.
 */
export const HOME_EXAMPLES = {
  dose: 'Your current intake of Berberine is 450 mg — 50% below the range we compare with (900–1500 mg).',
  doseNote: 'Pooled randomized trials in people.',
  overlap: 'NMN and NR overlap. Together they cost you about $72 a month.',
  overlapNote:
    "Our reviewed research includes no study of the two taken together, so we can't say whether taking both does more than taking one.",
  extra: 'Your current intake of Resveratrol is 250 mg, within the range we compare with (150–500 mg).',
  extraNote: 'Trials in people disagree, so this compound can score at most 60 out of 100.',
} as const;

/** Report: the waste card when we do not know what the scored compounds cost. */
export const WASTE_EXPLAINED =
  'An estimate range across a year: duplicate products, plus part of the spend on doses that no study we reviewed has used. Never a single false-precision figure.';
export const WASTE_NOT_ESTIMATED =
  'Not estimated. We don\'t have a monthly spend for the compounds we scored.';


// =============================================================================
// APPROVED COPY — Stack Report action sections (CLAIMS_COMPLIANCE §4d).
//
// Founder-authored, inserted verbatim. §4d added Adjust between Stop and Keep because the old
// two-section split forced a false choice: a live stack of NMN 250 mg, TMG 1000 mg and
// Berberine 500 mg put ALL THREE in Stop — including Berberine, the strongest evidence in the
// database, underdosed rather than unsupported — and left Keep an empty heading.
//
// The EMPTY sentences are not filler. §4d: "A section containing no items must state that
// plainly rather than rendering an empty heading. An empty Stop section is a finding in its own
// right and must read as one." An empty Stop is good news and has to read as good news.
//
// Adjust and Keep speak only of the DOSE (founder-approved 2027-01-01, §4d). Both sections hold
// compounds whose findings are mixed, and §4a forbids presenting mixed findings as positive. They
// used to say "The right compound" and "supported by evidence".
// =============================================================================
export const SECTION_DESCRIPTIONS = {
  Stop: 'Duplicate spend, and compounds the reviewed evidence doesn\'t support.',
  Adjust: 'Your dose is outside the range we compare with. Open each item to see what the studies found.',
  Keep: 'Your dose is inside the range we compare with. Open each item to see what the studies found.',
} as const;

export const SECTION_EMPTY_STATES = {
  Stop: 'Nothing in your stack looks like wasted spend.',
  Adjust: 'Every dose we could check sits inside the range we compare with.',
  Keep: 'Nothing in your stack is currently inside the range we compare with.',
} as const;

// Shown when the server is asleep and a visitor is waiting for it. Founder-approved 2027-01-01. The
// second sentence is left out on the report page, where nobody has typed anything.
export const SERVER_WAKING = 'Our server is waking up. This can take up to a minute.';
export const NOTHING_LOST = 'Nothing you typed is lost.';
