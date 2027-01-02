// Affiliate recommendation surface ("Start" section). Kept entirely separate from
// scoring-engine by hard constraint (TECH_DOCS §4, CLAIMS_COMPLIANCE §6): affiliate data must
// never influence evidence_tier, recommended_range, or the composite score, and this module
// must be un-importable by scoring-engine/ (and must not import it). Enforced by
// scripts/check-firewall.mjs.
//
// This module only SELECTS which founder-reviewed products to surface for a given stack. It
// emits no user-facing claim text and no disclosure copy — per-link affiliate disclosure lives
// in the frontend (CLAIMS_COMPLIANCE §6 / BRAND_GUIDELINES §7), rendered adjacent to every link.
import {
  TIER1_PRODUCTS,
  TIER3_BUNDLES,
  type CatalogProduct,
} from './catalog.js';

export type TierLetter = 'A' | 'B' | 'C' | 'D';

/** A compound present in the user's Stack Report (scored), used to select Start products. */
export interface RecognizedForStart {
  compoundId: string;
  canonicalName: string;
  evidenceTier: TierLetter;
}

/** Tier 1 group: one evidence-reviewed compound + the founder-mapped products for it. */
export interface StartTier1Group {
  compound_id: string;
  compound: string;
  /** The compound's established evidence tier — reflects the COMPOUND, never the product/brand. */
  evidence_tier: TierLetter;
  products: CatalogProduct[];
}

/** Tier 3 bundle as surfaced to the client (no tier badge; contents shown for relevance). */
export interface StartBundle {
  brand: string;
  product: string;
  href: string;
  contains: string;
  /**
   * Display names of contents this app has not evidence-reviewed (CLAIMS_COMPLIANCE §4e).
   *
   * DATA, NOT COPY. This module states at the top that it emits no user-facing claim text, and
   * that contract is why per-link disclosure lives elsewhere; turning these names into a
   * sentence here would break it. report-builder renders them through the §4e template, with
   * every other claim sentence, under the claim guard.
   *
   * STATIC — a property of the bundle, not of the reader. A bundle contains what it contains,
   * so this does not depend on the stack and nothing is threaded in from the report.
   */
  unreviewed_names: string[];
}

export interface StartSection {
  /** Evidence-reviewed compounds in the stack, each with its product options. */
  tier1: StartTier1Group[];
  /**
   * Always empty since 2027-01-02. It listed seven products for compounds the person does not take, on
   * every report. Kept so that a page opened before the change can still read the response.
   */
  tier2: [];
  /** Bundles whose reviewed compounds are all in the stack. */
  tier3: StartBundle[];
}

/**
 * Build the Start section for a stack. `recognized` is the set of evidence-reviewed compounds
 * PRESENT IN THE STACK REPORT (i.e. the scored compounds) — deduped by compound_id.
 *
 * - Tier 1: one group per recognized compound that has catalog products, in recognition order.
 *   Products are listed as given, no ranking (no price data; founder decision).
 * - Tier 3: a bundle is included only if the stack contains EVERY reviewed compound in it. One shared
 *   compound was enough until 2027-01-02, which offered NMN to people who only take TMG.
 *
 * The caller leaves out compounds that must not carry a link: under Stop, too high a dose, or a caution
 * that applies. That can only remove products. No score, dose or dollar figure crosses this boundary, and
 * affiliate data still cannot reach scoring (TECH_DOCS §4).
 */
export function buildStartSection(recognized: RecognizedForStart[]): StartSection {
  const byId = new Map<string, RecognizedForStart>();
  for (const r of recognized) if (!byId.has(r.compoundId)) byId.set(r.compoundId, r);

  const tier1: StartTier1Group[] = [];
  for (const r of byId.values()) {
    const products = TIER1_PRODUCTS[r.compoundId];
    if (!products || products.length === 0) continue;
    tier1.push({
      compound_id: r.compoundId,
      compound: r.canonicalName,
      evidence_tier: r.evidenceTier,
      products,
    });
  }

  const recognizedIds = new Set(byId.keys());
  const tier3: StartBundle[] = TIER3_BUNDLES.filter((b) =>
    b.containsCompoundIds.every((id) => recognizedIds.has(id)),
  ).map((b) => ({
    brand: b.brand,
    product: b.product,
    href: b.href,
    contains: b.containsDisplay,
    unreviewed_names: b.containsUnreviewedNames,
  }));

  return { tier1, tier2: [], tier3 };
}

export { EXCLUDED_HREFS } from './catalog.js';
export type { CatalogProduct } from './catalog.js';
