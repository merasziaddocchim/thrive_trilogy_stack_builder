# TECH_DOCS.md
**Project:** Thrive Trilogy — Stack Optimizer / Diagnosis Score
**Owner:** Ziad Meras, Founder, Thrive Trilogy
**Companion files:** `CLAIMS_COMPLIANCE.md` (source of truth for what claims are legally/ethically defensible — this file implements those rules technically, it does not restate them) · `BRAND_GUIDELINES.md` (voice/copy layer, references both)

---

## 0. Product summary

A web app that audits a user's supplement/peptide stack against a reviewed evidence database, producing (a) a composite **Stack Score** and dollar-denominated waste estimate, and (b) a Stop/Adjust/Keep/Start report. Core differentiators: inventory-aware (not just "what to buy"), evidence-tier-gated scoring (can't fake a high score with weak evidence), and a firewall between the score and affiliate monetization. Built as an extension of Thrive Trilogy's existing credentialed, citation-first content identity.

---

## 1. Data architecture

Three-layer model. Layers are separated so raw literature facts, editorial synthesis, and consumer-facing numbers are never blended in one place — this is what makes the system auditable.

**Layer 1 — Source registry:** one record per paper before any data is extracted from it.
```
SOURCE
- source_id, citation, doi_or_url
- study_type: [meta_analysis | systematic_review | RCT | cohort_observational |
               animal_model | in_vitro | case_report | mechanism_review]
- sample_size, population_match: [general_healthy_adult | older_adult_55plus |
               clinical_condition | animal_model | n/a]
- journal_tier: [tier_1_high_impact | tier_2_peer_reviewed | tier_3_preprint_or_low_impact]
- publication_date
- extraction_status: [pending_ai_extraction | ai_extracted | human_reviewed | rejected]
- reviewer_id, review_date, review_notes
```

**Layer 2 — Compound record:** extracted facts, AI-populated, human-review-gated before use in scoring.
```
COMPOUND
- compound_id, canonical_name, aliases, category
  (category maps to existing site pillars: nad_precursor | methylation |
   longevity_compound | delivery_modifier)
- mechanism_summary  (mechanism-level only — never benefit-level; see CLAIMS_COMPLIANCE.md §5)
- related_articles[]  (optional, each entry: {url, article_type: [educational | roundup]})
  # placement rule owned by CLAIMS_COMPLIANCE.md §6 extension (this is a claims/
  # endorsement rule, not a style choice); voice/placement application in
  # BRAND_GUIDELINES.md §8. Roundup articles are affiliate-adjacent and follow
  # the same disclosure rules as any other affiliate placement.

DOSE_RECORD (many per compound)
- dose_record_id, compound_id (FK), source_id (FK)
- studied_dose_min_mg, studied_dose_max_mg, studied_duration_weeks
- delivery_format: [standard_capsule | liposomal | sublingual | powder | injectable]
- outcome_measured, effect_direction: [positive | null_no_effect | negative]
- effect_size, extraction_method, reviewer_id, review_date

BIOAVAILABILITY_RECORD
- compound_id (FK), delivery_format, relative_bioavailability_pct, source_id (FK)

INTERACTION_RECORD
- compound_id_a (FK), compound_id_b (FK)
- interaction_type: [synergistic | redundant_pathway | antagonistic |
                      contraindicated_with_medication_class]
- mechanism_note, severity: [informational | caution | avoid], source_id (FK)
```

**Layer 3 — Scoring parameters:** the distillation layer the formula (§2) actually reads.
```
SCORING_PARAMETER
- compound_id (FK), goal_tag
- recommended_range_low_mg, recommended_range_high_mg
- evidence_tier: [A_strong | B_moderate | C_limited | D_preliminary]
- evidence_tier_rationale  (auto-generated, human-editable)
- bioavailability_adjustment_factor  (per delivery format)
- last_reviewed_date, contributing_source_ids[]
```

**Evidence tier derivation rule (mechanical, not judgment-call, so it's auditable):**
- **A:** ≥1 meta-analysis OR ≥2 independent human RCTs, adequate combined n, general/relevant population
- **B:** single human RCT, or multiple consistent cohort studies
- **C:** observational/cohort only, or animal studies with mechanistic plausibility
- **D:** in-vitro/animal-only, or a single small human study

**SUPERSEDED 2026-07-29 — the four bullets above are no longer the derivation rule.** Tier derivation is now owned by `CLAIMS_COMPLIANCE.md` §4a, which originates it; the list above is retained only as the pre-§4a history and must not be used to assign a tier. The n-threshold that this note previously recorded as unset is settled there too. Do not restate or reinterpret §4a here — this file implements it.

**Implementation status: PART ONE IN CODE, PART TWO OUTSTANDING.** Split deliberately, because only Part Two moves a score.

**Part One — landed 2026-07-30. Records the §4a inputs; moves no score.**
- **Two new `scoring_parameters` columns**, both **NULLABLE**: `outcome_proximity` (enum `outcome_proximity`: `clinical_outcome` · `surrogate_biomarker` · `performance_or_self_report`, the §4a Step 2 buckets) and `direction_of_evidence` (enum `evidence_direction`: the three `effect_direction` values plus `mixed`). `evidence_direction` is a **new** enum, not an extension of `effect_direction`, which is untouched: a single dose record cannot be `mixed`, a parameter aggregating several sources can.
- **Migration `0002_evidence_tier_inputs`** — additive only, `CREATE TYPE` inside `duplicate_object` guards and `ADD COLUMN IF NOT EXISTS`, so it is safe on every Render deploy like `0001`.
- **Backfill script** `src/db/corrections/2026-07-30-tier-inputs.ts` (`npm run db:tier-inputs`), idempotent, absolute-value writes. It also fills the three founder-resolved sample sizes. It reads the tier spread before and after and **aborts if any tier value would move**. Not yet run against production.
- **Direction is derived, never hand-assigned** — `src/db/derive-direction.ts` is the single implementation of §4a's derivation paragraph, used by both the backfill and the test that checks the stored value.
- **Nothing reads either column.** No change to `scoring-engine/`; sub-scores and composite SEI are byte-for-byte what they were.

**Part Two — applied in code 2026-07-30; not yet applied to production.**
- **`src/db/derive-tier.ts` is the single mechanical implementation of §4a Steps 1–3.** It takes a parameter's contributing sources (study type, effect direction, sample size) plus its stored `outcome_proximity` and returns a tier, exposing the intermediate ceiling/demotion/restoration values so the reasoning can be printed and asserted. Same shape and purpose as `derive-direction.ts`. The rule itself is **not** restated here — §4a owns it; if the two disagree, §4a is right and this file is the bug.
- **Same outcome required, 2027-01-01** (`CLAIMS_COMPLIANCE.md` §4a). The deriver also takes each source's `outcome_measured` and only counts trials toward restoration when that text matches, ignoring case and spacing. Different wording or no value blocks a restoration.
- **Nothing hardcodes a tier.** The correction script `src/db/corrections/2026-07-30-apply-tier-rule.ts` (`npm run db:apply-tier-rule`) computes every value through the deriver, and `src/db/derive-tier.test.ts` re-derives all 7 stored tiers on every test run, so tier drift cannot merge.
- **Two implementation points that a shortcut would get wrong**, both covered by tests: Step 3 counts only `RCT` sources and judges agreement **among those trials**, not from the parameter's stored `direction_of_evidence` (that field aggregates non-RCTs too, so it can read `mixed` where the trials themselves agree); and a `meta_analysis` never counts toward the two-or-more trials, because its replication is already in the Step 1 ceiling.
- **Known mapping gap for batch 2:** `study_type` records no field for what a meta-analysis pooled, so `meta_analysis`/`systematic_review` map to an A ceiling on the assumption the pooled studies were RCTs, which is what §4a requires. True for both batch-1 meta-analyses; a pooled *observational* review would need a schema change before it could be tiered correctly.
- **Evidence packs (2027-01-01).** Creatine (6 sources, 6 dose records, 2 scoring parameters), magnesium (3, 3, 1) and vitamin D3 (3, 3, 1) each live in `src/db/<name>-evidence.ts` and are listed in `src/db/evidence-packs.ts`. A pack is loaded only once its `_SIGN_OFF` date is set (`src/db/evidence-pack.ts`). All three were signed off by the founder on 2027-01-01.
- **Updates (2027-01-02).** `src/db/evidence-updates.ts` adds papers to compounds that are already live and corrects their records, under the same sign-off lock. The same deploy command loads them. `RANGE_ENDS` holds four trials, one for each range end that had no paper, and is **not signed off**.
- **Loading is part of the deploy.** `npm run db:load-evidence` (`src/db/load-evidence.ts`) loads every signed-off pack, each in one transaction, and adds nothing on later runs. Render's Build Command calls it by its first name, `db:add-magnesium`, so **merging a sign-off puts that compound live**. Keep that name until the Build Command is changed. To withdraw a compound, set its sign-off to null first, or the next deploy adds it back.
- All five of creatine's pooled analyses included randomized trials only, and each record says where that was confirmed. Loading magnesium switched on the dose question (§1a). Vitamin D3 has direction `null_no_effect` and no dose range. It is never scored: `src/compliance/no-effect.ts` routes it to `report.no_effect` (`CLAIMS_COMPLIANCE.md` §4h).
- **Not designed: a null or negative finding on a compound outside `no-effect.ts`.** It would go to Stop, but the row would still describe the dose, and the score would still count it as well spent. No evidence like that exists, and `no-effect.test.ts` fails if any is added.
- **`study_context_note`** (`src/compliance/study-context.ts`) is a per-compound sentence on report rows, Preview dose comparisons and the emailed copy. Null for every compound except creatine and magnesium.
- **Still owed:** the founder runs `db:apply-tier-rule` against production, and the result is verified in a real report rather than inferred from the script's exit code. Until then `seed-data.ts`/tests hold the §4a spread and production holds the pre-§4a one — `STATUS.md` §9 records both.

**User-side tables** (not detailed here — standard shape): `USER_PROFILE` (goals ranked, budget, risk tolerance), `USER_STACK_ITEM` (compound_id, dose taken, delivery format, price paid, source: photo-scan, manual, or free-text LLM-extraction — see §1a), `USER_LAB_RESULT`, `USER_FEEDBACK` (outcome self-report, feeds personalization — see §3).

---

## 1a. Intake parsing (implemented — built PR #2, live; extractor default is an open decision)

V1 uses a single free-text field (not structured product entry) for initial stack capture — founder decision, 2026-07-11, chosen over a simple fuzzy-match-only approach for better accuracy, and over a stubbed placeholder to avoid deferring the hardest part of the UX. Candidate compound + dose + price matches are extracted against `compounds.canonical_name`/`aliases`, each carrying a confidence level. Below a reasonable threshold, matches are surfaced to the user for confirmation/correction rather than silently accepted — UI: a dedicated "Confirm What We Found" screen, inserted between stack capture and the context questions. Both the extraction step and the confirmation screen are built and live.

**Architecture:** its own module, `backend/src/intake-parser/`, isolated from both `scoring-engine/` and `affiliate-engine/` — it feeds structured output *into* the scoring engine but does not live inside it, consistent with the firewall pattern in §4 (the firewall check covers this module). **Built and merged in PR #2, deployed, and matching free text against the live seeded database in production** (confirmed 2026-07-18). Behavior since built:
- **The default extractor is deterministic, not an LLM.** `POST /intake` uses a heuristic regex/fuzzy extractor; an `LlmExtractor` is an optional injectable interface that is **not** wired in by default. This diverges from the original free-text + LLM-extraction decision above, and **which one ships as the V1 default is still an open founder decision** (§8; also `STATUS.md` §9). Two dependents ride on that decision: whether bare numbers like "TMG 500" are assumed `mg`, and the Privacy Policy's LLM-provider disclosure.
- **Segmentation (PR #13):** input is split on newlines **and** commas/semicolons, parenthesis-aware, with trailing qualifier/commentary fragments merged back into the preceding compound while any fragment containing a real content word still surfaces as its own flagged row — so an unrecognized-but-real compound is never silently dropped.
- **Short names are never merged away (2027-01-01):** a line whose name is a letter-and-number code ("D3", "K2", "B12", "Q10") or a vitamin letter followed by a number ("C 500 mg") used to look nameless, so it was joined to the line above and the product disappeared. `nothing-lost.test.ts` puts every registry name and alias second in a list and fails if any is lost.
- **Numbers (2026-12-31):** a comma inside a grouped number ("1,000 mg") is a thousands separator, not a segment break. It used to split the line and leave a dose of 0. A number that belongs to a name written apart from it ("Omega-3", "KSM-66", "vitamin b 12") is never read as the dose. A dose of 0 is a missing dose. `rawText` always keeps exactly what the user typed.
- **Matching (2026-12-31):** a guess that covers only part of a label is `low` confidence, never `high`, so it is confirmed by the user. Vitamin and code names are compared by their code, so B3 can never match D3. `NOT_IN_REGISTRY` in `matcher.ts` lists common names that closely resemble a registry compound but are a different substance (nicotinamide is not NMN); they come back unmatched. **When a compound is added to the registry, remove it from that list** — a test fails if a name is in both.
- **Corrections are matched again (2026-12-31):** editing a name on the Confirm screen clears the old `compound_id` and re-runs the lookup. A failed lookup leaves the item unmatched and says so. It never falls back to sample data.
- **Mineral doses (2027-01-01, `CLAIMS_COMPLIANCE.md` §4g):** `POST /intake` marks an item `asksElemental` when it is a listed mineral (`src/compliance/elemental-dose.ts`, magnesium only) that has a scoring parameter. The Confirm screen then asks, and `POST /assessment` takes `dose_basis: elemental|compound|unsure|null` per item. Anything but `elemental` leaves that item unscored and sets `dose_notice`. No migration: the answer is stored in the session JSON.
- **Uncertain matches (2027-01-02):** a `low` match is sent as that compound only after the user says yes (`open-match.ts`, `build-payload.ts`).
- **Daily dose (2027-01-02):** `daily-dose.ts` works out the amount per day: "3 times a day", "BID", "every 8 hours", "morning and night", "once a week" (a daily average), "3 x 500 mg", "1 gram", "2,5 g", "1 000 mg". A stated total is never multiplied again. Anything with two readings returns `doseState: 'unclear'` with no dose, and the Confirm screen asks. A bare number above 100 is never read as grams.
- **Joined products (2027-01-02):** `joined.ts` separates "NMN 500mg and resveratrol 500mg", "+", "/", "with", full stops, and products with nothing between them. Before this, everything after the first was lost. The registry decides, so "morning and night" and "EPA/DHA" stay whole. `daily-dose.test.ts` holds the cases found on the live app; `plain-entries.test.ts` checks that ordinary entries read as before.
- **IU (2027-01-01):** `src/shared/iu.ts` converts IU for compounds with a fixed published factor, which is vitamin D only (1 mcg = 40 IU). Any other IU dose stays unconverted and unscored.
- **A failed `POST /intake` is an error, not a sample (2027-01-01):** the capture screen keeps what the user typed and asks them to try again. It used to show the sample stack as "what we found", with no notice. Sample data appears only when no backend is configured (a preview build), and the Confirm screen then says so. Preview and Report already worked this way.

**Compliance note:** disclosure is owned by `CLAIMS_COMPLIANCE.md` §7 — never "AI-verified" or similar overclaim, only a plain factual description of what happens. **While the heuristic extractor is the default, user-facing copy must not describe intake as "AI" at all** (§7's AI-washing rule cuts both ways; the confirmed fact lives in `CLAIMS_COMPLIANCE.md` §5b item 2, which also gates enabling any LLM extractor on updating the Privacy Policy *first*).

---

## 1b. Assessment session storage (implemented — founder decision, 2026-07-18)

Where an in-progress or completed assessment lives between `POST /assessment` and the later
`GET /assessment/:id/preview|report`. Replaces the original in-memory JS object (lost on every
Render restart/cold start, unsafe across instances). **This is not user data in the account
sense — it is anonymous, ephemeral session state.**

**Table — `assessment_sessions`** (new; added via Drizzle migration `0001_assessment_sessions`,
additive/non-breaking, does not touch the evidence tables):
```
ASSESSMENT_SESSION
- session_id   text PRIMARY KEY   -- a random, identity-free token; the same value returned as
                                     `assessment_id` by POST /assessment. Reuses the existing
                                     session identifier — no second ID system is introduced.
- data         jsonb NOT NULL     -- the assessment intake (stack items + profile). The report is
                                     DERIVED from this on read (single source of truth), not stored.
                                     Since 2026-12-31 it also holds the chosen monthly spend range
                                     and the medication/condition answer (yes / no / prefer not to say).
                                     Same 48h limit, still tied to no identity.
- created_at   timestamp NOT NULL
- expires_at   timestamp NOT NULL -- created_at + 48 hours; nothing is retained past this
- index on expires_at             -- speeds the expired-row sweep
```

**Anonymity / scope (hard rules):**
- **No accounts, no login, no email, no identity** tied to a session. `session_id` is an opaque
  random token (a UUID). The evidence database (`compounds`/`sources`/`dose_records`/…) is
  completely separate and unaffected.
- **48-hour cap.** Nothing persists beyond `expires_at`. This is the maximum lifetime, enforced two
  ways (below), not merely advisory.

**Expiry + cleanup (Render free tier has no cron/background jobs):**
1. **Lazy delete-on-read:** every session fetch checks `expires_at`; if past, the session behaves
   as *not found* (never an error) and the row is deleted.
2. **Sweep (extended 2027-01-01):** all expired rows are deleted when the server starts, every hour
   while it runs (`server.ts`), and before each new session. A free server sleeps when unused, so
   its start is the first visit after a quiet spell. Every step is best-effort: a cleanup hiccup
   never blocks a user's save. In a stretch with no visitors at all, expired rows wait for the next
   start. They are never readable, and the Privacy Policy says so.

**Failure behavior (never silent, never a raw 500):** a write failure returns
`503 session_store_unavailable` (the API never pretends a failed save succeeded); a read DB failure
returns `503`; a missing/expired session returns `404 session_not_found`. The frontend surfaces
these as a clear, retryable message (e.g. "we couldn't save your assessment — nothing you entered
was lost, try again" / "this assessment has expired — sessions are kept 48 hours") rather than
silently substituting sample data.

**Code:** `backend/src/api/services/session-store.ts` (pure logic + `SessionRepository` interface,
unit-tested via an in-memory repo), `session-repository.ts` (Drizzle/Postgres implementation).
Durable persistence of richer user-side tables (`user_profiles`/`user_stack_items`, §1) remains a
separate, later concern; this section only covers anonymous session bridging.

---

## 2. Scoring methodology — the composite formula

This section is the technical implementation of the ceiling principle agreed earlier: **weak evidence caps the achievable score regardless of dosing accuracy; dosing accuracy determines where you land within that cap.**

### Step 0 — What each item costs (added 2026-12-31)

```
Stated price                         always used as given
No stated price, spend range chosen  share = (range − Σ stated prices) / number of items with no price
                                     the range has two ends, so the share does too
No stated price, no range            unknown — the item has no weight and no waste figure
```
- The share is split across **every** unpriced item, including unreviewed and unrecognized ones. The user's range covers their whole stack, so giving it all to the scored items would overstate waste.
- The midpoint of the share weights the composite (Step 2). Waste (Step 3) is computed at each end, so an uncertain spend gives a wider range.
- If the stated prices already use up the range, there is no share left and unpriced items stay unknown.
- Per-item prices shown in the report, and overlap totals, use **stated prices only**. A share is an assumption, and is never displayed as the price of a product.
- The report says when a share was used (`spend_share_note`).
- Two ends of the range options are assumptions of ours: "$250+" is calculated with an upper end of $400, and "Under $25" starts at $0.

The even split is our assumption, not something the user told us, so the report always says so. The founder approved the sentence that states it on 2026-12-31 (`CLAIMS_COMPLIANCE.md` §9).

### Step 1 — Per-compound sub-score

For each compound `C` in the user's stack:

```
effective_dose = user_label_dose × bioavailability_adjustment_factor[user's delivery format]

Dosing Accuracy (DA), 0–100:
  if range_low ≤ effective_dose ≤ range_high:  DA = 100
  if effective_dose < range_low:                DA = 100 × (effective_dose / range_low)
  if effective_dose > range_high:                DA = max(0, 100 − 50 × ((effective_dose − range_high) / range_high))
    # overdosing is penalized more gently than underdosing — overdosing wastes money but
    # underdosing wastes money AND fails to deliver the intended structure/function benefit
    # at all. The 50× slope (asymmetric to underdosing) is CONFIRMED/locked as of 2026-07-12.

Evidence Ceiling (EC), by tier (CONFIRMED/locked 2026-07-12):
  Tier A → 100   Tier B → 80   Tier C → 60   Tier D → 40

Compound Sub-Score = min(DA, EC)
```

**Worked example:** NMN, user takes 150mg standard capsule, studied range 250–500mg, Tier B (single RCT).
`DA = 100 × (150/250) = 60`. `EC = 80`. `Compound Sub-Score = min(60, 80) = 60`.
Now compare: same 150mg dose, but Tier D evidence. `EC = 40`. `Compound Sub-Score = min(60, 40) = 40` — evidence weakness drags the score down below what dosing alone would suggest, which is the entire point of the ceiling design.

### Step 2 — Composite Stack Score

```
Base Score = Σ (Compound Sub-Score_i × $ spent on compound_i) / Σ ($ spent on all compounds)
```
Dollar-weighted, not a flat average — a $200/month underdosed compound should move the score more than a $8/month one. This also keeps the score intuitively tied to spend, which matters for the "this is costing you money" framing.

```
Safety Modifier:
  if any INTERACTION_RECORD with severity = "avoid" applies to the user's stack:
    Composite Score = min(Base Score, 50)
    AND render a separate, prominent safety flag (never buried inside the score number)
  else if severity = "caution" present:
    no score cap, but render an interaction note in the report
```
Safety issues are categorically different from optimization issues and must never be smoothed into a single number that could hide them — hence a hard cap plus a separate visible flag, not a weighted blend.

### Step 3 — Dollar waste figure (kept separate from the 0–100 score, not folded in)

```
Redundancy Waste = Σ (cost of every EXTRA product: the total is above our range and every
                       studied dose, and the rest still reach the range without it)
Underdosing Waste = for compounds with DA < 100, an estimated proportion of spend
                     not producing the intended structure/function benefit
                     (methodology: flag as an estimate range, not a false-precision figure)
Total Estimated Annual Waste = (Redundancy Waste + Underdosing Waste) × 12
```
**Products of one compound are added up first (2027-01-02).** `services/combine-products.ts` decides which products are extra before anything is scored. The rest become one input with their total dose and cost. An extra is scored on the total, which is the dose that is too high (`CLAIMS_COMPLIANCE.md` §4d).

**A dose that a reviewed study used is not waste (2027-01-02).** `db/studied-doses.ts` takes the lowest and highest dose from the compound's `dose_records`. A dose inside them adds nothing to the waste figure, even outside the range we compare with (`CLAIMS_COMPLIANCE.md` §4d). The score is unchanged. Needs no migration and no new evidence.

**Two different compounds on one pathway are not redundancy waste (2027-01-01).** NMN and NR feed the same pathway, but no reviewed study tests them together, so neither is counted as waste. The report states the overlap and its cost instead (`pathway_overlaps`). `services/pathway-overlap.ts` reads the `redundant_pathway` record in `interaction_records` and speaks only for pairs with approved wording (`CLAIMS_COMPLIANCE.md` §9). It never reaches the scoring engine.

**Why this stays a separate number rather than being baked into the composite score:** the dollar figure is the single most persuasive, concrete thing in the whole product — collapsing it into an abstract 0–100 index would bury the exact number that makes someone feel "this paid for itself." Show both, never merge them.

### Parameter sign-off status
- Evidence-tier ceiling values (100/80/60/40) — **CONFIRMED/locked 2026-07-12**
- Overdosing penalty slope (50×, asymmetric to underdosing) — **CONFIRMED/locked 2026-07-12**
- Minimum sample-size threshold for Tier A/B distinction — **RESOLVED as a written rule 2026-07-29: `CLAIMS_COMPLIANCE.md` §4a now originates tier derivation, including the pooled-n condition.** History, for the record: batch 1's assignments were made per-source and **personally verified against the primary sources by the founder** (all 12 sources, completed 2026-07-20 — `STATUS.md` §9); that review substituted for a formal threshold on that batch but never set one, which is why the derivation rule in §1 was not actually mechanical. §4a closes that. **It is written down but not yet applied** — see the implementation-status note in §1; the live values still come from the 2026-07-20 judgment, and §4a itself records which of them move once it is applied.

---

## 3. Evidence review pipeline

1. **Sourcing:** papers entered into `SOURCE` table (manual addition initially; consider automated literature-monitoring later).
2. **AI extraction:** LLM extracts `DOSE_RECORD`, `BIOAVAILABILITY_RECORD`, `INTERACTION_RECORD` fields from the source text. Status: `ai_extracted`. **Never used in scoring at this stage.**
3. **Human review gate:** a credentialed reviewer (initially Ziad; document the reviewer's qualification per record type for E-E-A-T purposes) checks each AI-extracted record against the primary source, corrects errors, and flips status to `human_reviewed`. Only `human_reviewed` records feed `SCORING_PARAMETER`.
4. **Scoring parameter synthesis:** when enough reviewed dose_records exist for a compound/goal pair, a scoring_parameter row is generated (semi-automated: system proposes a range/tier, reviewer confirms or adjusts).
5. **Outcome feedback loop:** `USER_FEEDBACK` (self-reported outcome) is logged per user per compound over time. This does **not** silently alter evidence_tier (that stays literature-grounded) — it powers a separate, clearly-labeled personalization layer ("users like you reported X") that is never presented as clinical evidence.

This pipeline **is** the claim in CLAIMS_COMPLIANCE.md §7 ("extracted by AI, verified against source by a credentialed reviewer before entering the database") — the claim must never say more than this pipeline actually does.

---

## 4. Compliance enforcement (technical hooks — rules themselves live in CLAIMS_COMPLIANCE.md)

- **Hard constraint:** no UI component may render a compound-specific claim string without a linked `evidence_tier` and `contributing_source_ids`. Enforce at the API layer (§6), not just in frontend discipline — the API should refuse to serve a claim object missing these fields.
- **Hard constraint:** the scoring engine and the affiliate-recommendation engine must be separate services/modules with no shared ranking logic — affiliate data (commission rate, partner status) must not be a queryable input anywhere in `scoring_engine/`. Enforce via code review checklist + a lint rule if feasible (e.g., a CI check that `scoring_engine/` imports contain no affiliate-related modules).
- **Hard constraint (same rule, extended 2026-07-24):** `article-engine/` — which selects thrivetrilogy.com article cross-links for the Report — is firewalled identically. Roundup articles are affiliate-monetized (`CLAIMS_COMPLIANCE.md` §6 extension), so article selection must never influence the score, and the module must not be importable by `scoring-engine/` (nor import it). Its only input is which compounds are in the Report — no score, dose, tier, or dollar figure. Implemented modules under guard, all bidirectional where noted: `scoring-engine/` ✗→ affiliate/article; `affiliate-engine/` ✗→ scoring; `article-engine/` ✗→ scoring; `intake-parser/` ✗→ affiliate/scoring/article. Enforced by `backend/scripts/check-firewall.mjs`, which exits non-zero on a violation and runs in three places: locally via `npm run lint`, and in CI (`.github/workflows/ci.yml`, added 2026-07-29) both inside `npm run lint` and again as a standalone step, on every pull request and every push to `main`. **A violation fails that CI run, and with branch protection enabled on `main` since 2026-07-29 that failure blocks the merge.** Gating comes from the repository's branch-protection settings, not from the workflow — a workflow cannot grant itself that power — so those settings are the authority on exactly which checks are required. Described as "build-gating" here until 2026-07-29; that was inaccurate, because no CI executed at all (the repo's only pipeline config was a `.gitlab-ci.yml` that could not run on GitHub, and neither Render nor Vercel runs this check). **Negative-probe coverage, corrected 2026-07-29:** this line previously said "each direction is proven by a negative probe in the test suite rather than assumed." All seven guarded directions above are enforced by the script, but only **two** are proven by a probe — `article-engine ✗→ scoring-engine` and `scoring-engine ✗→ article-engine`, both in `article-engine.test.ts`. The affiliate and intake-parser directions are enforced but unprobed. Adding the missing probes is open work.
- **Safety notes (2027-01-02):** `compliance/safety-notes.ts` adds up everything taken of a compound and returns the notes, plus the compounds that are too high. `assessment-service` uses that list, the §4d section and the health answer to decide which compounds are passed to `buildStartSection`. Findings can therefore remove a product link; they cannot add, rank or price one, and nothing from the affiliate side reaches the score.
- **Hard constraint:** claim copy generation must draw from the template bank in CLAIMS_COMPLIANCE.md §9 — no freehand LLM-generated claim sentences ship without going through the escalation path (CLAIMS_COMPLIANCE.md §11).
- Disclaimer component (CLAIMS_COMPLIANCE.md §5 language) renders adjacent to every report section, not just once in a footer.
- **Hard constraint (added 2026-07-24 after a production bug):** every outbound link to thrivetrilogy.com — affiliate `/go/` redirects and article links alike — MUST be constructed by the single shared utility `backend/src/shared/blog-url.ts` (`blogUrl()`), never written as a bare relative path. The app is served from `app.thrivetrilogy.com` while the blog and all `/go/` redirects live on the root domain, so a relative href resolves against the app and 404s silently — it is valid TypeScript, valid HTML, and invisible to the build. All 23 affiliate links shipped this way (see `STATUS.md` §7/§10). One utility, not one per engine: the same rule implemented separately in two modules is how affiliate-engine ended up wrong while article-engine was right. Enforced by regression tests in `affiliate-engine.test.ts` and `article-engine.test.ts`.
- The Stack Report renders four action sections in a fixed order: Stop, Adjust, Keep, Start. Section assignment is computed by the routing rule originated in CLAIMS_COMPLIANCE section 4d and implemented as a pure function in backend/src/compliance/finding-routing.ts. It sits under compliance/ rather than scoring-engine/ because section 4d makes the section itself a claim. A section holding no items renders its stated empty-section sentence rather than an empty heading.

---

## 5. Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Content/authority site | WordPress on Namecheap shared hosting | `thrivetrilogy.com` root — unchanged, existing SEO equity preserved |
| App frontend | Next.js (App Router) on Vercel | `app.thrivetrilogy.com` subdomain |
| App backend | Node.js (Express) on Render | Scoring engine, extraction pipeline, API — **confirmed** |
| Database | Neon (serverless Postgres) | Free tier: no expiration, 0.5GB/project, 100 CU-hrs/month, scale-to-zero. No credit card required. |
| Version control | GitHub | **Confirmed: monorepo**, two top-level folders (`backend/`, `frontend/`), each independently deployable (Render → `backend/`, Vercel → `frontend/`). Deviates from this doc's original two-repo suggestion — approved, easy to split later if needed. |

**Known constraints to design around:**
- Render free tier: 15-min inactivity spin-down, 30–60s cold start on next request, 750 shared instance-hours/month. **Do not let any SEO-critical or first-impression page depend on a live Render response** — static/marketing/methodology pages must be servable entirely from Vercel (SSG/ISR) with zero backend dependency. The free diagnosis preview (the "holy shit" moment) should either run its computation client-side/edge-side where possible, or the UI must show a designed loading state that gracefully absorbs a cold start rather than looking broken.
- Neon scale-to-zero adds its own reconnect latency on a cold database; stacks with Render's own cold start if both are asleep simultaneously. Mitigate with connection pooling (Neon's pooled endpoint) and by keeping the backend's own idle-to-request path efficient.
- **How the site copes (2027-01-01):** `frontend/src/lib/server-wake.ts`. Opening the audit calls `GET /health/db`, which wakes Render and Neon while the visitor types. It calls again at each step or key press only if the server has not answered for 14 minutes. Requests that are refused (429, 502, 503, 504) or fail without a status are retried after 2, 5 and 10 seconds, and everything gives up after 75 seconds. Emails are never retried. After 4 seconds of waiting, the first step and the report page say that the server is waking up, unless it has answered lately (`components/ui/ServerWaking.tsx`). Tested in `backend/src/api/server-wake.test.ts`. Marketing pages do not wake the server. **Limit, seen live the same day:** a sleeping server can be shielded by Cloudflare's robot check, which refuses requests for about a minute without waking it. The retries do not outlast that (`STATUS.md` §9).
- Plan to move off Render's free tier (to its ~$6–7/mo Starter tier) once real users depend on live scoring, to remove cold starts from the product experience — not a launch-blocker, but should be an explicit graduation trigger (e.g., "first week with >X daily active diagnoses run").

**Versions (updated 2027-01-01):** Next.js 16, React 19, zod 4 (both apps), drizzle-orm 0.45, @neondatabase/serverless 1. Next.js 14 had stopped receiving security fixes. Next.js 16 needs page `params` read asynchronously and has no `next lint`. The frontend never had an ESLint configuration, so the unused packages were removed rather than replaced. Check `npm audit` in both folders at least quarterly. What remained on that date was 4 moderate warnings in `drizzle-kit`, a development tool that is not part of the running app.

**Limits on what the API accepts (2027-01-01):** owned by `backend/src/shared/input-limits.ts`.
- **Stack text: 5,000 characters.** The parser's time grows with the square of some inputs. 50,000 digits blocked the server for 8 seconds, and the old 1 MB body limit allowed far more.
- **Values:** doses above 0 and up to 10 million in the unit typed, prices from $0 to $100,000, 150 items, registry ids only. The parser treats an impossible dose as a missing one, so the user is asked for it.
- **Requests:** 120 a minute per visitor, then `429` with `Retry-After`. `/health` is exempt. Body size: 100 KB. Report emails have their own daily limits (§6).
- Counts are in memory. That is enough for one Render instance. With several, each would keep its own.
- **Errors** are short JSON, never a page with a stack trace.

**Site headers (2027-01-01, `next.config.mjs`):** no framing by other sites, no content-type guessing, other sites never receive a report's full address, and no camera, microphone or location access. There is no Content-Security-Policy yet.

**DNS action item:** add a CNAME record for `app` in whatever DNS zone is authoritative for `thrivetrilogy.com` (currently Namecheap), pointing to Vercel, per Vercel's subdomain setup instructions. This does not touch the root domain's WordPress hosting.

---

## 6. API / data contracts (initial shape)

```
POST /assessment
  → { user_profile, stack_items[], labs?[] }
      # read from user_profile: goals, monthly_spend {low, high}|null, safety_flag yes|no|prefer_not_to_say|null.
      # stack_items includes items that were not recognized; they are never scored (§2 Step 0).
  → { assessment_id }

GET /assessment/{id}/preview
  → { stack_waste_score: number, headline_finding: string,
      evidence_tier_summary: {A: n, B: n, C: n, D: n} }
  # Also: sufficient_for_scoring; blocked_by: review|dose|spend|null — the ONE missing input that
  # keeps the score from showing; spend_share_note, coverage_note, interpretation_note.
  # headline_finding must be built from a §9 template in CLAIMS_COMPLIANCE.md — no freehand text

GET /assessment/{id}/report    (opens directly from the Preview; no email needed since 2027-01-01)
  → { composite_score: number|null,          # null = nothing scored. NEVER 0 for that case.
      not_scored_note: string|null,            # the reason, present only when the score is null
      safety_flag: boolean|null,               # an "avoid" interaction between two compounds
      pathway_overlaps: [{heading, body, source_ids[]}],   # also on the Preview; information only
      no_effect: {heading, description, items[]},   # §4h; never scored, never an action section
      dose_notice: {heading, body}|null,       # also on the Preview; a mineral left out (§4g)
      clinician_note: {heading, body}|null,    # the user answered "yes" to the pregnancy, medication or condition question
      safety_notes: {heading, intro, items: [{compound_id, compound, text, source}]}|null,   # CLAIMS §4i; on the Preview too. Replaced limit_note on rows, 2027-01-02
      stop: [{compound, reason, evidence_tier, source_ids[], est_monthly_waste|null}],
      adjust: [{compound, reason, evidence_tier, source_ids[], monthly_cost|null}],
      keep: [{compound, evidence_tier, source_ids[]}],
      start: [{compound, reason, evidence_tier, source_ids[], affiliate_link?}],
      total_estimated_annual_waste: {low, high}|null,   # null = nothing scored or spend unknown
      spend_share_note: string|null,
      article_links: {
        related_reading: [{compound_id, compound, articles: [{title, href}]}],  # educational
        start_roundups: [{compound_id, compound, articles: [{title, href}]}],   # Start ONLY
        hubs: [{title, href, relevance}],                                       # general only
        learn_more: {compound_id: {title, href}} } }                            # educational
  # plus email_options: {copy: bool, updates: bool} — what this backend is set up to send.
  # stop/adjust/keep rows also carry sources: [{label, url|null}], which is what users see
  # (CLAIMS_COMPLIANCE §5). source_ids stays for the claim guard and is not displayed.
  # every object in stop/adjust/keep/start MUST include evidence_tier + source_ids — enforced
  # per §4; API layer rejects/logs any internally-generated object missing these fields
  # stop/keep rows may also carry an optional `learn_more` educational link (never a roundup).
  # article_links comes from the firewalled article-engine (§4); hrefs are ABSOLUTE on
  # https://thrivetrilogy.com — the blog is a different subdomain from the app, so a relative
  # path would resolve against app.thrivetrilogy.com and 404.
```

```
POST /assessment/{id}/email    (added 2027-01-01)
  → { email, updates?: boolean }
  → 200 { sent: true, updates: "added"|"confirm"|"failed"|null }
    400 invalid_email · 404 session_not_found · 429 email_limit
    502 email_not_sent · 503 email_unavailable (no keys set)
```
- **Rules for the address and the content are owned by `CLAIMS_COMPLIANCE.md` §5b item 4.**
- `services/report-email.ts` renders the same report object as text and HTML. `services/email-providers.ts` calls MailerSend and MailerLite over HTTPS with no SDK. `compliance/report-copy.ts` holds the few sentences that otherwise live only in the frontend, and a test fails if the two differ.
- The list is contacted only after the report was accepted for sending. A list failure never turns a sent report into an error.
- **Limits:** 3 sends per report, 5 per visitor, 80 in total per day (`EMAIL_DAILY_LIMIT`), in memory, reset daily and on restart. A failed send does not count.
- **Settings** (all optional, see `backend/.env.example`): `MAILERSEND_API_KEY`, `MAIL_FROM`, `EMAIL_DAILY_LIMIT`, `MAILERLITE_API_KEY`, `MAILERLITE_GROUP_ID`, `SITE_URL`. Missing or wrong values switch the feature off; they never stop the server.

Every response object that carries a claim must satisfy the CLAIMS_COMPLIANCE.md §4 requirement (linked evidence tier + sources) at the schema level, not just by convention.

---

## 7. SEO & mobile architecture

- **Rendering strategy:** SSG/ISR (Incremental Static Regeneration) for all marketing, methodology, and "how we review" pages — these are the YMYL/E-E-A-T-critical pages (CLAIMS_COMPLIANCE.md §2) and must be fast, crawlable, and not dependent on Render being warm. Client-side rendering is acceptable for the interactive assessment flow and the post-auth dashboard, which don't need to be indexed.
- **Structured data:** `Person` schema for Ziad on methodology/authorship pages (direct E-E-A-T signal); `Organization` schema site-wide; `Article` schema on any long-form methodology content, mirroring what likely already exists on the WordPress site — keep the schema vocabulary consistent across both properties.
- **Sitemap/robots coordination:** `app.thrivetrilogy.com` needs its own `sitemap.xml` and `robots.txt`, submitted separately in Google Search Console alongside the existing WordPress property. Avoid content duplication between the blog's compound articles and the app's methodology pages — cross-link rather than restate.
- **Canonical tags:** required on any app page that overlaps in topic with an existing WordPress article (e.g., an NMN methodology page on the app vs. an NMN article on the blog) to avoid Google treating them as competing/duplicate content.
- **Core Web Vitals:** directly threatened by the Render/Neon cold-start stacking risk in §5 — treat LCP/TTFB on any page that calls the live backend as a first-class design constraint, not an afterthought.
- **Mobile-first:** Tailwind CSS with mobile breakpoints as the default design target (not desktop-first-then-adapt), touch-friendly assessment flow (large tap targets, minimal typing — favor selects/sliders over free text where the schema allows), test the cabinet-photo-scan flow specifically on mobile camera capture since that's likely the primary device for that interaction.
- **Legal/utility pages required on `app.thrivetrilogy.com`:** About, Affiliate Disclosure, Contact, Cookie Policy, Disclaimer, DMCA Policy, Do Not Sell/Share My Info, FAQ, How We Review, Privacy Policy, Terms & Conditions, Reviews. Requirement and reasoning (why these must be adapted from the root site rather than copied verbatim) owned by `CLAIMS_COMPLIANCE.md` §5a — this line only covers implementation: route as SSG pages alongside `/` and `/methodology` (backend-independent, per this section's rendering strategy).

---

## 8. Open questions / decision log

| Date | Decision needed | Status |
|---|---|---|
| 2026-07-03 | Backend language: Python/FastAPI vs Node/TypeScript | **Resolved — Node.js (Express)** |
| 2026-07-03 | Evidence-tier ceiling values (100/80/60/40) | **Resolved — CONFIRMED/locked 2026-07-12** |
| 2026-07-03 | Overdosing vs underdosing penalty asymmetry (50× slope) | **Resolved — CONFIRMED/locked 2026-07-12** |
| 2026-07-03 | Min sample-size threshold for Tier A vs B | **Resolved 2026-07-29** — subsumed into the Evidence Tier assignment rule originated in `CLAIMS_COMPLIANCE.md` §4a. Written down, **not yet implemented**; see the implementation-status note in §1 |
| 2026-07-11 | Intake extractor default: heuristic (deterministic) vs LLM | **Open.** Built heuristic-by-default in PR #2 and live; the LLM path is an injectable interface, not wired in. Diverges from the 2026-07-11 "free-text + LLM extraction" resolution below — that decision covered the *capture method* (free text), and the extractor question is now separable. Carries two dependents: bare-number unit assumption ("TMG 500" → mg?) and the Privacy Policy LLM-provider disclosure (gated by `CLAIMS_COMPLIANCE.md` §5b item 2) |
| — | Single-repo (monorepo) vs two-repo structure | **Resolved — monorepo**, two top-level folders, confirmed |
| — | Render graduation trigger (when to move off free tier) | Proposed: first week with meaningful live-scoring traffic — define threshold |
| 2026-07-10 | Article cross-linking placement (educational vs. roundup content from thrivetrilogy.com) | **Resolved** — see `related_articles` field in §1 and full rule in `BRAND_GUIDELINES.md` §8 |
| 2026-07-10 | Legal/utility pages: copy verbatim vs. adapt | **Resolved — adapt**, not verbatim copy; see §7 |
| 2026-07-11 | Stack capture method: structured entry/photo-scan vs. free-text + LLM extraction | **Resolved — free-text + LLM extraction**, confidence-gated with user confirmation step; see §1a |
| 2026-07-19 | Google Analytics functional opt-out: GA is **planned, not implemented** — it has never been tagged into this app. **Corrected 2026-08-05:** this row previously said "nothing exists in this repo either", which stopped being true when **Vercel Web Analytics was installed on 2026-08-04 (PR #32)** — a different vendor, which this row's GA-specific wording did not catch. Per `CLAIMS_COMPLIANCE.md` §5b (owning rule), that rule is **now vendor-agnostic**: any analytics, advertising or visitor-tracking technology requires (a) the Privacy/Cookie/Do-Not-Sell pages updated first, and (b) where it sets a cookie or a persistent identifier, or discloses personal information for cross-context behavioral advertising, a functional opt-out plus a GPC-honoring decision in the same change. Vercel Web Analytics is cookieless, so only (a) applied | **Open — future engineering item** for GA, paired with the founder's GA ad-features decision (Google Signals / ads personalization on or off), due at or before tagging |
| 2026-07-11 | Claude Code UI prompt corrected after independent audit (Gemini 3.1 Pro) surfaced 3 real gaps (scope bleed into backend work, incomplete legal page list, missing structured data requirement) + 1 self-caught gap (this architecture note was undocumented) | All 4 fixed; documentation-ownership pattern (rules belong in the owning doc, not a one-off prompt) reinforced again |
