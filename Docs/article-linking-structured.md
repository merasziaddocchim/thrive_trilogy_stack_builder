# Article Linking — Structured for Stack Optimizer Report

Rule (already established in CLAIMS_COMPLIANCE.md): EDUCATIONAL articles can link anywhere in the report, including Evidence Tier / Stop / Keep content, with the educational disclosure (they carry affiliate links — see CLAIMS_COMPLIANCE.md §6, corrected 2027-01-01). ROUNDUP articles (including single-brand review articles, per founder decision) are affiliate-adjacent — only link from the Start section, with the same disclosure treatment as a direct affiliate link. Per founder decision: where multiple roundups compete for the same compound, show all of them rather than picking one.

**Titles updated 2027-01-01** to match the live articles, most of which had been rewritten since this file was made. Slugs are unchanged. Two articles were reclassified the same day (marked below). When an article is retitled on the blog, update it here and in `backend/src/article-engine/catalog.ts`.

## NMN (Tier B)

### Educational (link anywhere, incl. Evidence Tier / Stop / Keep)
- NMN Dosing Protocol: The Evidence-Based Guide — /nmn-dosing-protocol-guide/ (highest relevance — direct dosing content, strong candidate for Stop/Keep row link)
- NMN Bioavailability: An Honest Chemical Audit of What Is Actually Known — /nmn-bioavailability-chemistry/
- Liposomal NMN vs Sublingual vs Capsules: An Honest Chemist’s Audit of the Absorption Claims — /liposomal-nmn-vs-capsules-bioavailability/
- Sublingual NMN Bioavailability: What the First Human Comparison Found — /sublingual-nmn-bioavailability-liposomal-capsule/
- NAD+ Nootropic vs NMN: Does Either One Help Your Brain? — /nad-nootropic-vs-nmn-brain-performance/
- TMG and Methylation: Do You Need TMG With NMN? — /tmg-supplement-methylation-nmn/ (dual-tagged, also under TMG)
- The NAD+ Salvage Pathway: How Your Body Recycles NAD+ — /nad-salvage-pathway/ (dual-tagged, also under NR)
- NAD+ and Longevity: What This Molecule Actually Does to Your Cells — /nad-longevity-molecule/ (dual-tagged, also under NR)

### Roundup (Start section only, affiliate-adjacent disclosure)
- Best Liposomal NMN Supplement 2026 — /best-liposomal-nmn-supplement-2026/
- Best NMN Supplement USA 2026 — /best-nmn-supplement-usa/
- Best NMN Supplements 2026 — /best-nmn-supplements-2026/
- Best NAD+ Supplements 2026 — /5-best-nad-supplements-2026/ (dual-tagged, also under NR)
- Renue by Science Review: DoNotAge and ProHealth Audited on the Actual Trial Data — /renue-by-science-review-vs-donotage-prohealth/
- NMNBio Review: A Chemist's Verdict — /nmnbio-review/ (single-brand review, treated as roundup per founder decision)
- Renue by Science NMN Review 2026: What the Certificate Actually Proves — /renue-by-science-nmn-review/ (single-brand review, treated as roundup per founder decision)
- NMN Stack: Build Your Complete NAD+ Longevity Protocol — /nmn-stack-longevity-protocol/ (recommends products — moved from Educational, founder decision 2027-01-01)
- NMN vs NR: Which NAD+ Precursor Actually Wins? — /nmn-vs-nr-nad-precursor/ (dual-tagged, also under NR; recommends products — moved from Educational, founder decision 2027-01-01)

## NR (Tier — pull from live evidence data)

### Educational
- The NAD+ Salvage Pathway: How Your Body Recycles NAD+ — /nad-salvage-pathway/ (shared with NMN)
- NAD+ and Longevity: What This Molecule Actually Does to Your Cells — /nad-longevity-molecule/ (shared with NMN)

### Roundup
- Best NR Supplements 2026 — /best-nr-supplements-2026/
- Best NAD+ Supplements 2026 — /5-best-nad-supplements-2026/ (shared with NMN)
- NMN vs NR: Which NAD+ Precursor Actually Wins? — /nmn-vs-nr-nad-precursor/ (shared with NMN; moved from Educational, founder decision 2027-01-01)

## Berberine (Tier A)

### Educational
- Berberine vs Metformin: 5 Critical Differences a Chemist Actually Cares About — /berberine-vs-metformin/
- Dihydroberberine vs Berberine: What One Human Trial Actually Showed — /dihydroberberine-vs-berberine/

### Roundup
- Best Berberine Supplements 2026 — /best-berberine-supplements-2026/

## Resveratrol (Tier — pull from live evidence data)

### Educational
- Resveratrol Bioavailability: Why So Little Reaches Your Blood Unchanged — /resveratrol-brick-dust-paradox/

### Roundup
- Best Resveratrol Supplements 2026 — /best-resveratrol-supplements-2026/

## TMG (Tier B)

### Educational
- TMG vs Methylfolate: Which Lowers Homocysteine Better? — /tmg-vs-methylfolate/
- Methylation Supplements: Who Needs Them and What the Trials Show — /methylation-supplements-guide/
- TMG and Methylation: Do You Need TMG With NMN? — /tmg-supplement-methylation-nmn/ (shared with NMN)
- MTHFR Supplement Protocol: What Each Genotype Needs — /mthfr-supplement-protocol/ (methylation-adjacent)

### Roundup
- Best TMG Supplement 2026 — /best-tmg-supplement-2026/
- Best Methylation Supplement 2026 — /best-methylation-supplement-2026/

## Hub pages (hardcode as general/homepage links, NOT per-compound Report links unless a natural single-compound fit exists)
- NAD+ Precursors: A Chemist’s Complete Guide — /nad-precursors/ (NMN + NR relevant)
- Methylation Supplements: A Chemist’s Guide to Folate, B12 and TMG — /methylation/ (TMG relevant)
- Longevity Compounds: What the Human Evidence Says — /longevity-compounds/ (general)
- Supplement Delivery Systems: Bioavailability Decoded — /delivery-systems/ (general)

## EXCLUDED — compounds not in the 5-compound evidence database (no Report placement exists yet; keep for future use, don't wire into Report now)
Urolithin A (2 articles), Spermidine (3 articles), Fisetin (1 article, + 1 shared w/ Quercetin), AKG/CaAKG (1 article), Quercetin (2 articles), p-Synephrine (1 article), general "Best Liposomal Supplement 2026" and "Best Longevity Supplements 2026/UK" (not single-compound specific), MTOR VS AMPK (general mechanism, not single-compound), Supplement Delivery Systems guide post (general, distinct from the hub page above).

## Placement guidance
- Educational articles: reasonable to link from the Stop/Keep row copy for that compound (e.g. a small "Learn more" link), and/or a general "Related reading" list.
- Roundup articles: only in the Start section, grouped per compound, with the same per-link disclosure treatment as affiliate links (already established pattern from PR #16).
- Dual-tagged articles (e.g. "NMN vs NR") should appear under both compounds where relevant, not just one.
