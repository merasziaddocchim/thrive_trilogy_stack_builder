# CLAIMS_COMPLIANCE.md
**Project:** Thrive Trilogy — Stack Optimizer / Diagnosis Score
**Owner:** Ziad Meras, Founder, Thrive Trilogy
**Purpose:** Single source of truth for what claims this product is allowed to make, in what language, and why. `TECH_DOCS.md` and `BRAND_GUIDELINES.md` both derive from this file — they should reference it, not restate it.

> **This is not legal advice.** This document is an internal engineering/content reference compiled from public regulatory guidance, current as of the "last verified" dates below. It is not a substitute for review by a qualified FTC/FDA-side attorney before launch, before any paid marketing spend, and before any material change to the scoring methodology or claim templates. Regulatory posture, especially around AI, is moving fast — see §7.

---

## 0. The one rule that generates all the others

**This product compares a user's stack against published research parameters. It does not diagnose, treat, or prescribe.**

Every claim the app renders must be phrasable as a *factual comparison* ("your dose of X is Y% below the range studied in [source]") and never as a *clinical recommendation* ("you should take more X" / "X will improve your Y"). This single distinction is what keeps the product on the safe side of DSHEA's disease-claim boundary, FTC's health-claim substantiation standard, and Google's YMYL quality bar simultaneously. When in doubt about any specific sentence the app might generate, this is the test to apply first.

---

## 1. Regulatory landscape summary

Four separate authorities apply to this product, each with a different failure mode. They are not interchangeable and a fix for one does not automatically fix another.

| Authority | What it governs | Failure mode | Teeth |
|---|---|---|---|
| Google Search Quality Rater Guidelines (YMYL / E-E-A-T) | Content quality/trust signals for anything that could affect health, financial stability, or safety | Loss of organic visibility, not a legal penalty | None directly — but ranking is the whole SEO strategy |
| FTC Health Products Compliance Guidance + FTC Act §5 | Truthfulness and substantiation of health-related claims in advertising, incl. apps | "Unfair or deceptive act or practice" | Injunctions, consumer redress, civil penalties |
| FTC Endorsement Guides (16 CFR Part 255) | Affiliate links, material connections, paid-for-rank | Deceptive endorsement | Up to ~$51,744 per violation per day (statutory max, FTC Act §5) |
| FDA — DSHEA / 21 CFR 101.93 | The boundary between permitted structure/function claims and disease claims for dietary supplements | Product/claim gets treated as an unapproved drug | Primarily applies to manufacturers/labeling; relevant to us by extension (see §5) |
| Emerging state AI/ADMT law (Colorado, California, others) | Disclosure obligations for automated decision-making systems | Failure to disclose AI involvement / consequential-decision role | Varies by state; Colorado moving to AG enforcement in 2027 |

**Last verified:** July 3, 2026, against primary sources listed in §9.

---

## 2. Google YMYL / E-E-A-T

- YMYL is not a law — it's Google's internal framework for how strictly a page's quality is scrutinized. A topic is YMYL if "inaccuracies could significantly impact someone's health, financial stability, or safety" (Search Quality Rater Guidelines, Sept. 11, 2025 revision).
- Google is **not anti-AI**. Current guidance: AI-assisted content with genuine editorial oversight, expertise, and added value can rank well; AI content with zero added value gets the lowest possible rating. Raters are specifically trained to look for evidence of editorial review and the absence of typical AI failure modes (invented references, generic filler, inconsistent claims).
- **What this means for us:** every scoring-methodology and claims page needs a named, credentialed author (Ziad Meras, M.Sc.), a visible "last reviewed" date, and citation depth consistent with the rest of the Thrive Trilogy site. This is free, compounding SEO benefit, not just risk mitigation — the E-E-A-T signal and the compliance signal are the same signal.
- Practical minimums: author bio/credentials attached to the methodology page; review-cadence statement; no page that reads as templated/mass-produced without page-specific reasoning.

---

## 3. FTC health-claims substantiation

Source: FTC Health Products Compliance Guidance (Dec. 20, 2022), which superseded the 1998 Dietary Supplements Advertising Guide and **explicitly extends to health-related apps**, not just product ads or labels.

Key standard: health benefit claims require **"competent and reliable scientific evidence"** — defined as evidence conducted and evaluated objectively by qualified experts, using procedures generally accepted in the field, sufficient to support the claim in light of the entire body of relevant evidence. As a general rule, this means randomized controlled human clinical trials; the FTC does not require a specific number of RCTs, but quality outweighs quantity, and independently replicated findings carry more weight than a single study.

Other operative rules:
- If an ad has more than one reasonable interpretation, **each** interpretation must be substantiated.
- Implied claims count the same as express claims (FTC's own examples: lab-coat imagery implying clinical proof; a "90% of cardiologists" statistic implying cardiac benefit).
- **Significant limitations must be disclosed.** E.g., a fatigue-reduction claim must be qualified so users understand only people with an actual deficiency are likely to benefit. This is a direct argument for surfacing evidence tier and population-match alongside every score component, not just in a footnote.
- If the literature is mixed, you cannot advertise as though the science is settled — the claim must reflect the actual weight of evidence.

**What this means for us:** the evidence-tier ceiling (§4) exists specifically to satisfy this standard programmatically — a Tier D compound cannot generate language implying proven benefit, regardless of how well-dosed the user's intake is.

---

## 4. Evidence tier → language mapping

This table is the literal contract between the scoring database (`TECH_DOCS.md` §2) and any copy the app renders. No claim about a compound should exceed the phrasing ceiling for its evidence tier.

| Tier | Definition | Permitted phrasing strength | Required hedge |
|---|---|---|---|
| A — Strong | Pooled randomized human trials measuring a clinical outcome or established clinical marker | May state dose comparison plainly: "studied doses in human trials range from X–Y mg" | None required beyond standard disclaimer |
| B — Moderate | Randomized human trial evidence, one step short of Tier A | Same dose-comparison language, but qualify source count: "a clinical trial found..." (singular, not "studies show") | "based on limited human trial data" |
| C — Limited | Human evidence exists but is unreplicated, uncontrolled, or conflicting | Comparison language must be prefaced: "preliminary research suggests..." | Explicit "not yet confirmed in human trials" where applicable |
| D — Preliminary | No controlled human trial evidence | No dose-adequacy claim permitted at all — score for this compound is capped (see `TECH_DOCS.md` §2 ceiling logic) regardless of dosing accuracy | "based on early-stage / non-human research only" |

### What each Evidence Tier means

These definitions describe how strong the evidence is. They do not describe
a single study design, because a parameter can arrive at the same tier by
more than one route through the assignment rule in section 4a.

Evidence Tier A. Multiple randomized human trials have been pooled and
analysed together, and they measured a clinical outcome or an established
clinical marker rather than an indirect one. This is the strongest tier
available and few compounds reach it.

Evidence Tier B. Randomized controlled human trials support this, one step
short of Tier A. A parameter reaches Tier B by one of three routes: pooled
trials that measured only an indirect marker; independent controlled trials
that agree with each other on an indirect marker; or a controlled trial
measuring a clinical outcome directly. This is genuine controlled evidence,
though not the strongest form of it.

Evidence Tier C. Human evidence exists but has not been independently
confirmed. This covers uncontrolled or observational studies; a single
controlled trial measuring an indirect marker or a physical performance
outcome; and controlled trials that do not agree with each other. A Tier C
rating does NOT mean the evidence is animal-only or poor quality. It means
the evidence has not been replicated in a way that would rule out chance. A
well-run human trial can sit at Tier C.

Evidence Tier D. Either there is no controlled human trial evidence at all,
with support coming from laboratory work, animal studies, or review
articles that do not themselves test the compound in people; or the human
evidence is both uncontrolled and limited to an indirect marker. This is
the weakest tier.

**The short form on the methodology page (founder-approved 2027-01-02).** A test checks it word for word:
- **A:** "Randomized human trials, pooled together, that measured a health outcome or an established clinical marker."
- **B:** "Randomized human trials, one step short of Tier A. Usually they measured an indirect marker or physical performance."
- **C:** "Human studies that have not been independently confirmed: one trial of an indirect marker or performance, trials that disagree, or studies without a control group."
- **D:** "No controlled human trials: laboratory or animal work, reviews, or uncontrolled human studies of an indirect marker."

None of these four tiers states whether the compound worked. Tier describes
how strong the evidence is, not what it found. A compound can sit at Tier C
because one good trial found nothing, which is a different situation from
sitting at Tier C because nobody has run a second trial. Direction of
evidence is recorded in its own field, and any user-facing statement about
what the evidence found must draw on that field and never on the tier.

Rule: the app must never render a recommendation string without a linked `evidence_tier` and `contributing_source_ids` — this is a hard technical requirement carried into `TECH_DOCS.md` §4, not a stylistic preference.

---

## 4a. Evidence Tier assignment rule (originated 2026-07-29)

Evidence Tier is a property of a compound-outcome scoring parameter, not of
an individual source. Sources carry no tier. A parameter's tier is derived
from the sources listed in its contributingSourceIds.

This rule replaces per-source founder judgment, which was adequate for
batch 1's twelve sources but does not scale. It applies to batch 2 onward
AND retroactively to batch 1, because the Spend Efficiency Index compares
compounds against one another: a tier derived from judgment and a tier
derived from this rule are not comparable, and mixing them makes the
ranking meaningless.

Three steps, in order.

Step 1 - Design sets the ceiling. The best study design among the
parameter's contributing sources sets the highest tier attainable:
- Meta-analysis or systematic review of human randomized controlled trials
  gives a ceiling of Evidence Tier A
- Human randomized controlled trial gives a ceiling of Evidence Tier B
- Human non-randomized, open-label, or observational study gives a ceiling
  of Evidence Tier C
- Mechanistic, animal, in vitro, or narrative review gives a ceiling of
  Evidence Tier D

Step 2 - Outcome proximity may demote, never promote. Judged on what the
study actually measured:
- Clinical outcome, validated clinical marker, or head-to-head comparison
  against an established therapy: no demotion
- Surrogate biomarker, meaning a measure believed to track a clinical
  outcome but not itself one: demote one tier
- Physical performance or subjective self-report: demote one tier

Step 3 - Replication may restore one tier lost in Step 2. It can never
raise a parameter above its Step 1 ceiling. Restoration requires all of
the following:
- two or more independent human randomized controlled trials
- their findings agree in direction
- a pooled sample size of at least 30 participants across those trials

Only randomized controlled trials can restore. An observational,
single-arm, or open-label study can establish a ceiling in Step 1, but it
cannot confirm a finding in Step 3: replication means an independent test
capable of being wrong, and an uncontrolled study is not that test.

A meta-analysis cannot trigger restoration. Its replication is already
reflected in the Step 1 ceiling, and counting it again would double-count
the same evidence.

Direction of evidence is recorded separately and is never folded into the
tier. A well-conducted trial that finds no effect is strong evidence of
absence, not weak evidence. Evidence Tier expresses the quality of the
evidence; direction expresses what it found. Conflating them would assign
identical scores to "no adequate study exists" and "an adequate study found
this does not work" - opposite conclusions. For a product whose purpose is
telling a user what to stop buying, that distinction is the point.
Direction is a separate field on the scoring parameter, and no user-facing
statement drawn from it may be presented as an Evidence Tier.

Batch-1 assignments under this rule:
- Berberine x metabolic_health: meta-analysis of RCTs, clinical outcome
  measured head-to-head against an established therapy, Evidence Tier A
- TMG x healthy_aging: meta-analysis of RCTs, surrogate biomarker,
  restoration not available to a meta-analysis, Evidence Tier B
- NR x healthy_aging: two human RCTs, surrogate biomarker, findings do not
  agree in direction so restoration is unavailable, Evidence Tier C
- NMN x metabolic_health: human RCT ceiling, surrogate biomarker, only one
  contributing RCT so restoration is unavailable, Evidence Tier C
- NMN x training_and_recovery: human RCT, performance endpoint, single
  study, Evidence Tier C
- Resveratrol x metabolic_health: two human RCTs, surrogate biomarker,
  findings do not agree in direction, Evidence Tier C
- TMG x training_and_recovery: human RCT, performance endpoint, single
  study, Evidence Tier C

Three assignments change when this rule is applied: NR x healthy_aging from
Evidence Tier B to C, NMN x metabolic_health from B to C, and NMN x
training_and_recovery from B to C. Each rested on founder judgment that is
not defensible under a stated rule. The batch-1 distribution moves from one
A, four B and two C to one A, one B and five C. This lowers the NMN and NR
sub-scores and therefore the composite Spend Efficiency Index of any stack
containing either compound. That is a live, user-visible change. It must be
verified in production rather than assumed from a merge, and it is not
applied by the change that introduces this rule.

Same outcome required (adopted by the founder 2027-01-01; this was the open
refinement to settle before batch 2). The trials counted in Step 3 must have
measured the same outcome. Two trials of different outcomes do not replicate
each other. The pooled sample counts only the trials that share the outcome.
This only adds a condition: if any contributing randomized trial disagrees in
direction, restoration is still blocked. Where a trial's outcome is not
recorded, or is recorded in different words, it does not count as the same.
It changes no batch-1 assignment.

Why it matters: without it, listing two small agreeing trials beside a
meta-analysis would lift a performance result from Tier B to Tier A, so the
choice of papers could set the tier.

Deriving direction of evidence. A parameter's direction is derived from the
effect directions recorded on the dose records of its contributing sources.
If every contributing source recorded a positive effect, the parameter's
direction is positive. If every contributing source recorded no effect, it
is null. If the contributing sources disagree with one another, it is
mixed, and a mixed direction must never be presented to a user as either a
positive or a null finding. If any contributing source recorded a harmful
effect, that takes precedence over every other value and the direction is
negative regardless of what the other sources found: a harm signal is not
averaged away by findings that did not look for harm.

---

## 4b. Unit inference disclosure (originated 2026-07-31)

The intake parser may infer a dose unit when a user enters a bare number
following a recognized compound. It may do so only from a default unit stored
on that compound's record, derived from the human-reviewed evidence database,
and never from a global constant, a product label, a brand catalogue, or any
affiliate source.

Where no default unit is stored for the compound, no unit is inferred and the
dose remains unparsed.

Every inferred unit must be displayed to the user on the Confirm screen,
stating the value as entered and the unit applied, and must remain editable
before scoring. An inferred unit that is not shown to the user must not be
scored.

Compound-match confidence and dose completeness are separate states and must
be presented separately. The absence of a dose is not evidence of an uncertain
compound match and must not be rendered as one.

**A dose is per day (2027-01-02, wording founder-approved the same day).** Studied ranges
are per day, so the daily amount is worked out from what was typed, and the Confirm
screen shows it as "1500 mg per day" above the user's own words. Where the text can be
read in two ways ("250-500 mg", "500 mg, 2 capsules"), nothing is chosen. The item is
left without a dose and the user is asked:
> "We couldn't tell your daily dose from this. Use the pencil to enter it, or this item won't be scored."

---

**An uncertain match is never scored (wording founder-approved 2027-01-02).**
The Confirm screen asks, and only a yes lets the guess through. Without an answer the
item counts as one we could not recognize. Beta-alanine was once guessed to be TMG, and
the report told that person to stop the TMG they really took.
> You typed “NMM 500mg”. Is that NMN (Nicotinamide Mononucleotide)?
> Yes, that’s it / No, it’s something else
> We’re not sure what one or more items are. Answer the question to have them scored, or continue again to leave them out.

## 4c. Outcome matching disclosure (originated 2026-08-01)

A user's stated priority goal selects which compound-outcome scoring parameter
is used to score each item in their stack. A compound may carry parameters for
several outcomes, or for none matching the user's stated priority.

Where a parameter exists for the user's stated priority, it is used and no
disclosure is required.

Where no parameter exists for the user's stated priority, the parameter with
the highest Evidence Tier is used, ties broken by outcome name in ascending
alphabetical order, so that the selection is deterministic and reproducible.
The selection must never depend on database row order.

Any finding scored against an outcome other than the user's stated priority
must say so on the surface where it appears, naming both the outcome the user
chose and the outcome the finding was measured against. A finding presented
without that statement asserts a relevance it does not have: an Evidence Tier
earned for metabolic health is not evidence for training and recovery, and the
dose range attached to that parameter is the range studied for that outcome,
not for the user's.

Priority selection determines both the Evidence Tier shown and the dose range
used to compute dosing accuracy. Both derive from the same parameter, and this
disclosure covers both.

---

## 4d. Finding routing (originated 2026-08-01)

Every scored item in a Stack Report is placed in exactly one action section.
The section a finding appears in is a recommendation about the user's
spending and their regimen, and is therefore a claim in its own right,
independent of the sentence rendered inside it.

Sections are evaluated in this order, and the first matching rule places the
item.

Stop. The spend is not buying the user anything. An item is placed here when
the user's other products of the same compound already cover it (see "Several
products of one compound" below); when its Evidence Tier is D; or when its
recorded direction of evidence is null or negative, meaning an adequate
study looked and found no effect, or found harm. An absent direction of
evidence means the value has not been derived and is never grounds for Stop.
One exception: a null finding on a nutrient listed in §4h goes to its own
section instead.

Adjust. The dose needs the user's attention. An item is placed here when its
dose falls outside the range we compare with, or when no studied dose
range exists for it and the dose therefore cannot be checked against
research. Any item placed in Adjust must state the finding that put it
there, regardless of its Evidence Tier: a section that names an action must
show its reason.

Keep. The dose falls inside the studied range and the evidence supports the
compound.

An Evidence Tier of C is not by itself grounds for Stop. Tier C means the
evidence has not been independently confirmed; it does not mean the compound
does not work, and section 4 states so explicitly. The evidence ceiling
already lowers the Spend Efficiency Index for a Tier C item, and routing it
to Stop as well would penalise the same fact twice and tell the user to
abandon a compound the reviewed evidence does not contradict.

No section may render a prescriptive dose. A finding may state the user's
dose, the range we compare with, and the distance between them. It
may not instruct the user to take a specific amount. The section name
carries the action and the sentence carries the evidence. Recommending a
dose is clinical advice and this product does not give it.

**The range is ours, and we say so (2027-01-02, wording founder-approved the same day).**
The range in `scoring_parameters` is our selection. It is narrower than what studies
have given people, so it may never be called "the range used in human research".
For six of the seven scored compounds that was contradicted by our own study records.
- A dose outside our range that a reviewed study did use is **not counted as waste**,
  and the row says so. It still lands in Adjust, and the score does not change.
- The studied doses are read from `dose_records` and never typed in by hand.
- A duplicate is still waste, whatever its dose.
- No row may quote the user's own number back as a dose that studies used.
> "Studies we reviewed have tested doses from {lowest} to {highest} mg, so we don't count this as waste."

Beside Estimated Annual Waste:
> "An estimate range across a year: duplicate products, plus part of the spend on doses that no study we reviewed has used. Never a single false-precision figure."

**Several products of one compound (founder-approved 2027-01-02).** They are
one dose from several bottles, so they are added up and get one row. A product is
extra, and goes to Stop, only when the total is above both our range and every dose a
reviewed study used, and the others still reach the range without it. Between products
that could equally go, the dearer one does. Before this, every copy but one went to Stop:
two 250 mg NMN capsules, together inside the range, were reported as waste.
> "This adds up your 2 products."
> "This counts 1 of your 2 products. We couldn't read a daily dose for the rest."
> "Your products of this compound add up to 2000 mg a day, which is above the range we compare with and above every amount tested in the studies we reviewed. Without this 1000 mg product, the rest still add up to 1000 mg."

**Section descriptions (founder-approved 2027-01-01; "the studied range" became "the range we compare with" on 2027-01-02, founder-approved the same day).** A compound with mixed
findings is not grounds for Stop, so it lands in Adjust or Keep. Section 4a
says mixed findings must never be presented as positive, so these two
descriptions speak only of the dose:
> **Adjust:** "Your dose is outside the range we compare with. Open each item to see what the studies found."
> **Keep:** "Your dose is inside the range we compare with. Open each item to see what the studies found."

The emailed copy uses the first sentence of each: it has nothing to open and
prints every detail. If a scored compound without a studied range is ever
added, the Adjust sentence stops being true and needs new wording.

A section containing no items must state that plainly rather than rendering
an empty heading. An empty Stop section is a finding in its own right and
must read as one.

---

## 4e. Recognized but unreviewed compounds (originated 2026-08-05)

The compound registry and the evidence database are separate. A compound may
be recognized by name without its evidence having been reviewed. Recognition
means only that the app can identify what the user typed. It carries no
statement about the compound.

A recognized compound with no scoring parameter has no Evidence Tier, no
studied dose range and no direction of evidence. It must not be assigned a
tier, must not be routed to Stop, Adjust or Keep, and must not be given a
default or placeholder grade of any kind. Absence of review is not a finding,
and must never be rendered as one.

Such a compound is listed separately from the action sections, stating plainly
that it has not been reviewed and is not scored.

An unreviewed compound must not carry a purchase link. A link placed beside a
compound the app has not assessed is a recommendation the evidence does not
support.

Where any compound the user entered is excluded from the Spend Efficiency
Index, every surface that presents that score must state how many of the
user's compounds it covers. A composite presented without that statement
asserts a scope it does not have. Naming one surface is not sufficient: this
paragraph originally named the report alone, and the Preview rendered the same
unqualified score for as long as it did.

An item the app could not recognize at all is also a compound the user entered.
It is excluded from the score, so it counts in that total. (Added 2026-12-31.)

**Where nothing is scored, no score is shown (added 2026-12-31).** The Spend
Efficiency Index is absent, not zero, and Estimated Annual Waste is absent, not
$0. A 0 is a grade, and a stack made up of compounds we have not reviewed was
rendering as 0/100. The reason takes the number's place. Stop, Adjust and Keep
are not rendered either, because their empty-state lines ("Nothing in your stack
looks like wasted spend") would be findings nobody made.

## 4f. Score interpretation (originated 2026-08-06)

The sentence rendered beside the Spend Efficiency Index is a claim about why
the score is what it is. It must name the constraint that actually bound the
score, and it must not attribute the score to dosing where dosing did not bind
it.

A composite score does not identify its own cause. The same value can arise
from a well-dosed compound with limited evidence or a badly-dosed compound
with strong evidence, and these call for opposite responses from the reader.
An interpretation selected on the score alone therefore asserts something the
score does not establish.

Two facts about the scored items determine the sentence: whether any scored
dose sits outside its studied range, and whether any scored item's evidence
ceiling is below its maximum. Both may hold, and neither may hold.

**The dose half is asked directly (corrected 2027-01-01).** It was previously
inferred from whether dosing bound the score, meaning dosing accuracy below the
evidence ceiling. Those are different questions. A dose 20% below its range has
a dosing accuracy of 80, so under a Tier C ceiling of 60 it does not bind, and
the report said every dose was inside its range above a row stating that one
was not. The approved sentences are unchanged; only their selection is. The
sentence used where a dose is outside and evidence caps the score states the
dose as a fact and attributes the limit to the evidence, so it is true whether
or not dosing also bound.

The four approved sentences (a test checks that the code matches them). On 2027-01-02 "the range used in
human research" became "the range we compare with" in all four, founder-approved the same day:

| A scored dose is outside its range | Evidence caps the score | Sentence |
|---|---|---|
| no | no | Every dose we scored sits inside the range we compare with, and every compound we scored is at Evidence Tier A. |
| no | yes | Every dose we scored sits inside the range we compare with. What limits this score is the strength of the evidence behind these compounds, not your dosing. |
| yes | no | Some of your doses sit outside the range we compare with, which is what limits this score. |
| yes | yes | Some of your doses sit outside the range we compare with, and the evidence behind some compounds limits how high this score can go. |

"Every dose we scored" replaced "Every dose you entered" on 2027-01-01. A stack
can hold items that were not reviewed or not recognized. Their doses were never
compared and they have no Evidence Tier, so the sentence must not speak for
them. "Every compound" became "every compound we scored" the same day, for the
same reason.

Where no scored dose is outside but at least one scored compound has no studied
range, neither statement can be made and no sentence is rendered. No compound
is in this position as of 2027-01-01. One added in a later evidence batch would
need a new approved sentence (§11.3).

The interpretation sentence is claim copy and is held with all other claim
copy, subject to the same guard. It must not be authored in a rendering
component.

The interpretation sentence accompanies the Spend Efficiency Index on every
surface that presents it. A score shown without it leaves the reader to supply
their own explanation for a number that does not explain itself.

## 4g. Mineral doses: the mineral or the whole compound (2027-01-01, wording founder-approved the same day)

Magnesium trials report elemental magnesium. Pure magnesium glycinate is about
14% magnesium, so the same "1000 mg" can mean 1000 mg or about 141 mg. The
entry does not say which.

- Where a mineral has reviewed evidence, the Confirm screen asks what the dose
  counts. Only "the mineral itself" may be compared with a studied range or
  scored. No answer counts as not confirmed.
- **Nothing is converted.** A percentage would be a guess: labels name blends,
  hydrates and mixtures. US labels must give the mineral's own weight in the
  Supplement Facts box (21 CFR 101.36), so the user is sent there.
- A mineral left out for this reason is named, with the reason, on the Preview,
  the report and the emailed copy. It is not a finding and is not styled as one.
- Above the US upper limit for supplements, the row says so and links the
  source. Products of one mineral are added up first. The note changes no score
  and no section, and never tells anyone what to take (§4d).
- This covers magnesium only. Zinc needs the same before it gets any evidence.
- Live since 2027-01-01, when magnesium's evidence was loaded.

**On the Confirm screen:**
> **Is 400 mg the magnesium itself?**
> Studies count only the magnesium, not the whole compound, such as magnesium glycinate. On the label, look for the “Magnesium” line in the Supplement Facts box.
> - Yes, it’s the magnesium itself
> - No, it’s the whole compound
> - I’m not sure

After "No" or "I'm not sure", a box for the number:
> Magnesium you take a day, in mg, from that line
> No label nearby? Leave this empty. We’ll leave magnesium out of your score.

Once a number is typed, the last line becomes:
> We’ll use 340 mg of magnesium.

Once, if the question is skipped:
> One question about your magnesium is still open. Answer it to have it scored, or continue again to leave it out.

**When it was left out:**
> **We left magnesium out of your score**
> "Studies count only the magnesium in a supplement, and we don't know whether your dose does. Look for the "Magnesium" line in the Supplement Facts box on the label, then run the audit again with that amount."

(With one product counted and another not, the heading says "some of your magnesium".)

**Above the limit:**
> "Your supplements add up to 400 mg of magnesium. That is above 350 mg, the US daily upper limit for magnesium from supplements and medicines. Going over it can cause diarrhea, nausea and cramping. The limit does not apply to magnesium a physician told you to take."

(Source linked beside it: NIH Office of Dietary Supplements. "At least" is added when one product could not be counted.)

## 4h. Nutrients with no added benefit found (2027-01-01, rule and wording founder-approved the same day)

§4d sends a null finding to Stop, because the spend is not buying anything. For
a nutrient the body needs, that says more than the trials showed. They tested
taking EXTRA, often in people who already had enough, and the app does not
know the reader's level.

- A compound listed in `backend/src/compliance/no-effect.ts` whose direction is
  null goes to its own section, never to Stop, Adjust or Keep.
- It is not scored and not counted as waste. Whether the money is wasted
  depends on something the report cannot see. §4e's coverage sentence says so.
- It asks for nothing and is not styled as an action. Who the trials did and
  did not study is shown with the finding, never behind a tap.
- On the Preview, its tier is never shown alone. "Tier A" means the result is
  well supported, not that the compound worked (§4a).
- Every compound needs its own approved sentences. A null finding on a compound
  the body does not need still goes to Stop, and a negative one always does.
- Only vitamin D3 is listed.

**Section:**
> **No added benefit found**
> Studies of these found no effect on the outcomes named. They are left out of your score and waste estimate, because whether you need them depends on things this report cannot see.

**Vitamin D3, always shown together:**
> Pooled trials found no significant effect of vitamin D on bone fractures or on deaths from any cause.
>
> These trials tested taking extra. In the largest one we reviewed, nearly 9 in 10 people tested already had an adequate vitamin D level, and everyone could take up to 800 IU of their own. So this does not mean you can skip the amount official guidelines recommend, and it says little about a deficiency. One 2024 guideline also suggests vitamin D for some groups, including people aged 75 and over and during pregnancy. If a physician told you to take it, don't stop without asking them.
>
> (link: Endocrine Society guideline, 2024)

**Vitamin D3, tier rationale:**
> "Two meta-analyses of randomised trials and one trial of 25,871 people found no significant effect on their main outcomes, including fractures and deaths from any cause. These are health outcomes rather than markers, so nothing was taken off the rating. A high tier means the result is well supported, and here the result is no effect."

**Vitamin D3, above the US upper limit** (source linked: NIH Office of Dietary Supplements):
> Your supplements add up to 5000 IU of vitamin D. That is above 4000 IU, the US daily upper limit for vitamin D from food and supplements together. Too much can cause nausea, muscle weakness, confusion and kidney stones. A physician may set a higher dose for a time to treat a deficiency.

("At least" is added when one product could not be counted.)

**On the Preview, beside the tier:**
> Studies found no effect. Your full report says what they tested.

**When nothing else in the stack could be scored:**
> Nothing here is scored, because studies found no effect for what we have reviewed in your stack. The details are below.

Doses in IU are converted for vitamin D only, at 40 IU to 1 mcg (NIH). Every
other compound's IU stays unconverted (§4b).

## 4i. Safety notes (2027-01-02, rule and wording founder-approved the same day)

The live app said nothing about 20 g of berberine a day and never mentioned
pregnancy. A safety note now comes first on the Preview, the report and the
emailed copy, above the score.

- **A note is not a finding.** It moves no score, grades nothing and changes no
  section. It may therefore be shown for a compound we have not reviewed; §4e
  still holds for everything else about that compound.
- **Too much:** the total of everything taken of a compound is above a US upper
  limit, or above both our range and every dose in our studies. Everything of one
  compound is added up first. The limits for magnesium (§4g) and vitamin D (§4h)
  moved here from their rows, with the same words.
- **Published cautions** on pregnancy, breastfeeding, medicines or the liver are
  shown whenever the compound is in the stack, whatever the dose. Each was read on
  the page it links to. A new one needs a source and founder approval.
- **Zinc, selenium and vitamin C:** the three limits come from NIH fact sheets that
  refuse automated reading. They were first seen in search results only. The founder
  was asked to check them on the page and approved them (2027-01-02).
- **No product link** is offered for a compound under Stop, for one with a "too
  much" note, or, when the person answers yes to the health question, for one with
  a caution (§6).
- The health question covers pregnancy and breastfeeding. It stays one question and
  never asks which one applies.

> **Safety notes for what you take**
> These are not part of your score. Talk to a physician or pharmacist if any of them applies to you.

> Your daily total is 20000 mg of NMN. That is above the range we compare with and above every amount tested in the studies we reviewed, so we can't say it is safe. Talk to a physician before going on with this amount.
> Your supplements add up to 100 mg of zinc. That is above 40 mg, the US daily upper limit for zinc from food and supplements together. If your label gives the weight of a whole compound, such as zinc gluconate, the zinc in it is less. Talk to a physician before going on with this amount.
> Your supplements add up to 800 mcg of selenium. That is above 400 mcg, the US daily upper limit for selenium from food and supplements together. Talk to a physician before going on with this amount.
> Your supplements add up to 5000 mg of vitamin C. That is above 2000 mg, the US daily upper limit for vitamin C from food and supplements together. Talk to a physician before going on with this amount.

| Compound | Caution | Source |
|---|---|---|
| Berberine | People who are pregnant or breastfeeding should not use berberine, and it should not be given to infants. It might also interact with medicines. | NCCIH, In the News: Berberine |
| Ashwagandha | Ashwagandha should be avoided during pregnancy and should not be used while breastfeeding. It might interact with some medicines, including those for diabetes, high blood pressure and the thyroid, and with sedatives. Liver injury has been reported, although rarely. | NCCIH, Ashwagandha |
| Curcumin | Turmeric supplements may be unsafe during pregnancy. Liver damage has been reported in some people who used curcumin products made to absorb better. | NCCIH, Turmeric |
| Green tea extract | Liver injury has been reported in some people who used green tea extracts, although it is uncommon. Green tea may also interact with medicines. | NCCIH, Green Tea |
| CoQ10 | CoQ10 may interact with warfarin, a blood thinner, and with insulin. It may also not be compatible with some types of cancer treatment. | NCCIH, Coenzyme Q10 |
| Melatonin | People with epilepsy, and people who take blood thinners, need to be under medical supervision when taking melatonin. Its safety in pregnancy and breastfeeding has not been studied enough. | NCCIH, Melatonin |
| Vitamin K2 | In one study, low doses of vitamin K2 weakened the effect of a blood thinner of the same type as warfarin. Its authors say people who take these medicines should avoid vitamin K2 supplements. | Theuwissen 2013, doi:10.1111/jth.12203 |

**The health question:**
> Are you pregnant or breastfeeding, do you take a medication, or do you have a condition that could affect supplement safety? We don't ask which one — this only helps us flag when a clinician conversation may be worth having.

## 5. DSHEA / FDA structure-function boundary

Source: 21 U.S.C. § 343(r)(6); 21 CFR 101.93(f)–(g); FDA Small Entity Compliance Guide on Structure/Function Claims.

**Important scope note:** DSHEA's notification and disclaimer requirements technically bind **dietary supplement manufacturers** making claims on their own product labeling — not third-party informational tools like ours. We are not required to file FDA notifications. However, the *substantive line* between structure/function claims and disease claims is the best available legal definition of "safe health claim language" in this space, and FTC's advertising standard for health-related apps effectively imports the same logic. We adopt it voluntarily as our own bar, both for legal safety and because it's the same standard the rest of Thrive Trilogy's content already meets.

**Permitted (structure/function):** statements describing a nutrient's role in normal body structure/function, or the documented mechanism by which it acts to maintain that structure/function. Example pattern: "Magnesium contributes to normal muscle function."

**Not permitted (disease claim) — a statement is a disease claim if it explicitly or implicitly claims the product:**
- Has an effect on a specific disease or class of diseases
- Has an effect on the *signs or symptoms* of a specific disease (scientific or lay terminology)
- Has an effect on an abnormal condition associated with a natural process, where that condition is uncommon or can cause significant/permanent harm
- Is a substitute for a drug/treatment, including via citation of disease-use literature in a way that implies treatment
- Uses the word "disease"/"diseased" outside a general, non-specific statement

**How papers are named in a report (2027-01-01):** by authors, journal, year and pages, with a link to the paper, and never by title. This applies to every compound. Two berberine papers have titles about treating diabetes, and the same report lists berberine products for sale, which is the citation case above. Showing titles would need a founder decision and, ideally, attorney review. One of the magnesium papers is in a journal named *Hypertension*; the journal's name is shown, because leaving it out would make the paper impossible to find. Raise it in the same review. Code: `backend/src/compliance/source-links.ts`.

**The FDA's own required disclaimer language** (for reference/tone-matching, even though we're not required to file it):
> "This statement has not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease."

**Our adapted, non-supplement-manufacturer equivalent** (to be finalized with BRAND_GUIDELINES, draft below):
> "This report compares your stack against published research and is for informational purposes only. It is not medical advice, has not been evaluated by the FDA, and is not intended to diagnose, treat, cure, or prevent any disease. Consult a physician before making changes to your regimen, especially if you take medication or have a medical condition."

Placement rule borrowed from 21 CFR 101.93(d): the disclaimer should sit adjacent to the relevant claim with no intervening material, or be linked via a consistent symbol — a single footer disclaimer on a long report is **not** sufficient by this standard, and also fails FTC's "clear and conspicuous" proximity test (§6).

---

## 5a. Legal and utility pages — required on the app, and why they can't be copy-pasted

The root site (thrivetrilogy.com) already has: About, Affiliate Disclosure, Contact, Cookie Policy, Disclaimer, DMCA Policy, Do Not Sell/Share My Info, FAQ, How We Review, Privacy Policy, Terms & Conditions, Reviews. The app subdomain (`app.thrivetrilogy.com`) needs equivalents — but **these must be adapted, not copied verbatim**, for a compliance reason, not just a style preference:

- **The app collects materially different data than the blog does.** The assessment intake captures stack/health-adjacent inputs (goals, budget, current supplements, potentially lab data) that a content blog's Privacy Policy was never written to disclose. A verbatim copy would be **factually inaccurate about what the app actually collects and does with it** — which is itself a misrepresentation risk under the same FTC framework as any other unsubstantiated claim (§3), independent of anything scoring-related.
- **Affiliate Disclosure needs to explicitly cover the Start section's product links**, using the same "clear and conspicuous" proximity/prominence/presentation/placement test as §6 — a root-site disclosure written for blog content doesn't automatically satisfy per-placement disclosure inside an interactive report.
- **Terms & Conditions needs to reflect the tool's actual function** (a comparison/audit tool, not a content-only site) — including the same "not medical advice" framing established in §5's disclaimer language.

**Rule:** use the root site's existing pages as the legal baseline and starting framework (they already reflect Thrive Trilogy's established positions on liability, disclosure, and disclaimer language), then update each one specifically for what the app collects and does. Treat verbatim duplication as a compliance risk (inaccurate disclosure) and a maintenance risk (drift between two copies), not a shortcut. (Implementation/routing: `TECH_DOCS.md` §7.)

---

## 5b. Confirmed data-practice facts — the source of truth for legal-page disclosures

**Purpose:** the single place where operational facts stated on the legal pages are confirmed and owned. Legal-page copy (`frontend/src/lib/legal-content.ts`) must *state* these facts and reference this section — it must never originate or contradict them. Anything not listed here is still unconfirmed and keeps its founder-review flag on the page. Founder-confirmed 2026-07-19 unless noted.

1. **Assessment data retention (corrected 2027-01-01).** No name, email or account is attached. An assessment is stored under a random token. After 48 hours nobody can open it, and it is deleted by the next sweep: when the server starts, every hour while it runs, and before each new assessment. In a period with no visitors the server sleeps, so deletion waits for the next visit. The database provider may also keep short-lived backups. Pages must therefore say that it *cannot be opened* after 48 hours and *is then deleted*, never that it is automatically deleted after or within 48 hours. Avoid "anonymous" as a promise: a random token is not proof of anonymity under privacy law. Implementation: `TECH_DOCS.md` §1b.
2. **Intake parsing processor (current fact, dated — not a permanent guarantee).** As of 2026-07-19, free-text stack entries are processed by deterministic text-matching software that we run. **No LLM/AI provider is used for intake parsing.** *(Corrected 2027-01-01: this item said "our own infrastructure" and "no third party receives the user's entry". Vercel, Render and Neon are hosting companies, and Neon stores the entry.)* Disclosure rule: word this as a statement of current practice, dated, so it does not become false-by-omission if an LLM extractor ships later. **Gate:** enabling any LLM extractor requires updating the Privacy Policy and this section *before* it takes effect. Corollary of §7 (AI-washing cuts both ways): while intake is heuristic, user-facing copy must not describe it as "AI."
3. **Analytics — Vercel Web Analytics is active; Google Analytics is not implemented** (corrected 2026-08-05, superseding the 2026-07-19 entry). Vercel Web Analytics was installed in PR #32 on 2026-08-04 and runs on every page of the app. It is the only analytics tool implemented anywhere. Per its vendor documentation it sets no cookies and writes nothing to the visitor's device; visitors are identified by a hash generated server-side from the incoming request, valid for a single day and then reset, so a visitor cannot be recognized across days or across sites. Recorded data points are anonymous, are not tied to an individual or to an IP address, and the service does not collect information that would allow a browsing session to be reconstructed across applications or websites. Data is used for aggregated statistics only. Because no personal information is sold, and none is disclosed for cross-context behavioral advertising, no CCPA or CPRA opt-out is required for this tool and a Global Privacy Control signal has nothing to act on. That conclusion rests on this tool's design as documented by its vendor, and holds for this tool only. **Rules that bind when ANY analytics, advertising, or visitor-tracking technology is added or changed — not only Google Analytics:** (a) the Privacy Policy, Cookie Policy, and Do Not Sell page must be updated *before* the technology becomes active; (b) if the technology sets a cookie, writes any persistent identifier to the visitor's device, or discloses personal information for cross-context behavioral advertising, then a *functional* opt-out that actually stops the data flow, plus a GPC-honoring decision, must ship in the same change; (c) the CCPA/CPRA posture must be re-decided at that point under the §11 conservative default. The 2026-07-19 version of this rule named Google Analytics specifically, and a different vendor was added without triggering it — the rule is vendor-agnostic from this correction forward. **Still open for Google Analytics specifically, if it is ever added:** its advertising-features configuration (Google Signals / ads personalization on or off), which determines whether it counts as "sharing".
4. **Email (rewritten 2027-01-01, when report email was built).** The report opens without an email address. Where sending is set up, the report page offers an optional copy. Facts the legal pages must state:
   - **The address is used for that one send and then dropped.** It is not written to the session, any table, or any log. The report stays anonymous.
   - **MailerSend delivers it** and therefore receives the address and the report's findings, including the safety notes and the pregnancy, medication or condition note when there are any. Open, click and content tracking are switched off on every email, in code.
   - **The updates list is a separate, unticked box.** Ticking it sends the address, and nothing else, to **MailerLite**. Nothing about the stack or the answers may ever be sent there.
   - **No product, bundle or article links in the email.** It is a message the person asked for. Commission links would make it an advertisement, with the postal-address and opt-out rules of CAN-SPAM attached.
   - **Misuse limits** count by IP address in memory only: every request per minute, and report emails per day. They are cleared within a day and never saved or linked to a report.
   - **Gate:** with no keys set, nothing is offered and nothing is collected. Storing addresses ourselves, adding tracking, or adding content to the MailerLite call requires updating the Privacy Policy and this item *first*.
4a. **Companies that handle visitor information (2027-01-01).** Vercel (website, visitor count), Render with Cloudflare in front (server), Neon (database), MailerSend (report emails), MailerLite (updates list). The Privacy Policy lists them by name. Add a company there *before* it receives anything. **Free text can contain anything:** the app never asks for a medication or a diagnosis, but it must not claim that it never receives one.
4b. **Who runs it (2027-01-01).** Ziad Meras, as an individual. No company is registered. The pages name the founder as the person responsible. A country and a postal address are **not** published, until a lawyer has advised (`STATUS.md` §9).
5. **DMCA designated agent (confirmed):** Ziad Meras, `legal@thrivetrilogy.com` (changed from `support@` on 2026-08-05). Still open: mailing address and U.S. Copyright Office agent registration. If the agent is ever registered, the registered address must match the address published on the DMCA page — settle any further change before filing, not after.
5a. **Public contact addresses (confirmed 2026-08-05, superseding the 2026-07-19 single-address entry).** Two addresses are published, each with a defined purpose. `support@thrivetrilogy.com` is for general contact and product questions. `legal@thrivetrilogy.com` is for privacy and data requests, the Do Not Sell or Share channel, DMCA notices, and any other legal notice. A third address, `merasziad@thrivetrilogy.com`, exists but is published on no page and must not be added to one: a role address survives a change of hands and a personal address does not. Any page that directs a reader to a channel must publish the address for that channel, or link to the page that does. Still open: whether a mailing address is needed on any page.
6. **Terms & Conditions governing law (confirmed): State of Delaware, USA.** Still open: dispute-resolution mechanism; attorney confirmation of warranty/liability language.
7. **Reviews page scope (confirmed): product/compound/brand reviews only — no app/service customer testimonials.** If testimonials are ever introduced, this item re-opens and they must first be reviewed against the FTC Endorsement Guides (§6).

---

## 6. FTC endorsement / affiliate rules — the score/affiliate firewall

Source: 16 CFR Part 255 (Guides Concerning Endorsements and Testimonials); FTC's own worked example is close to a direct blueprint for this product's core risk.

**The precedent that matters most:** FTC describes a hypothetical headphone-ranking website. If the operator accepts payment in exchange for higher rankings, the rankings are deceptive **regardless of any objectivity disclaimer** — disclosing "we receive payments" does not cure it, because the payment determines the rank itself. If the operator does *not* take payment for rank, but does earn affiliate commissions on referrals, the site must **clearly and conspicuously disclose that it receives such payments.**

**Direct implication for this product:** the diagnosis score and the "start" (affiliate) recommendations must be computed by genuinely independent logic — affiliate relationships must never influence `evidence_tier`, `recommended_range`, or the composite score. This has to be true, checkable, and stated, not just asserted. Suggested public claim: *"Your Stack Score is calculated independently of any affiliate relationship. Products we link to may earn us a commission; this never affects your score or evidence ratings."*

**What may be offered (founder-approved 2027-01-02).** Products are shown only for reviewed compounds in the person's own stack, and a bundle only when the stack holds every reviewed compound in it. Findings can take a product away (§4i) and never add or rank one. The former "Also available" list, seven products unrelated to the stack, is gone.

**FTC's four-factor "clear and conspicuous" test** — every disclosure on the platform should pass all four:
1. **Proximity** — physically close to the claim/link it qualifies
2. **Prominence** — large/visible enough to notice without effort
3. **Presentation** — plain language, not legal jargon or a platform's built-in badge alone
4. **Placement** — unavoidable before the consumer reaches the endorsement, not buried behind a click or scroll

Additional operative rules:
- Compliant wording example: "This is a paid link that supports this report." Non-compliant: "commissionable link."
- Each individual ad/placement needs its own disclosure — one disclosure at the top of a long report does not cover every affiliate link further down the page.
- A disclosure is required regardless of dollar value — even a small commission or a free product requires disclosure.

**Extension: affiliate-adjacent third-party content.** The firewall isn't limited to direct affiliate links — it applies to any content that functions as a product endorsement, including linking out to the existing thrivetrilogy.com blog. That content splits into two categories with different rules:
- **Educational/mechanism content** (dosing protocols, bioavailability guides, mechanism explainers) exists to explain, not to rank or sell. It may be linked from anywhere in the Stack Report, including Evidence Tier and Stop/Keep content, **with the disclosure below**. *(Corrected 2027-01-01. This section used to say these articles make no purchase recommendation and need no disclosure, and the report told users they "recommend no product". All 16 were checked that day and every one carries affiliate links, as do 2 of the 4 hub pages.)*
- **"Best X Supplement" roundups and single-brand reviews** rank or recommend specific purchasable products and are themselves affiliate-monetized — these carry the *same* endorsement risk as a direct affiliate link, per the headphone-website precedent above. **Linking one from inside a Stop/Keep finding or Evidence Tier explanation would blur the independence claim in the same way a paid ranking would** — these must be treated as Start-section/marketing-only content, subject to the same disclosure rules as any other affiliate placement.

Practical test before linking any article from inside the app: does it rank or recommend specific purchasable products? If yes, it's Start-section-only. If it only explains a mechanism, dose, or delivery format, it may appear anywhere, with the educational disclosure below. (Implementation: `TECH_DOCS.md` §1 `related_articles[]` field, tagged `educational`/`roundup`; the founder's per-compound mapping is `Docs/article-linking-structured.md`; voice/placement application in `BRAND_GUIDELINES.md` §8.)

**Approved disclosure wording for roundup-article links (added 2026-07-24).** A roundup link needs the same *treatment* as an affiliate link — per-link, adjacent, same size, plain language — but **not the same sentence**, because the affiliate sentence would be false:

| Placement | Approved wording | Why |
|---|---|---|
| Direct affiliate/product link | "This is a paid link that supports this report." | Accurate: the click itself is monetized |
| Roundup or single-brand review article on thrivetrilogy.com | **"This is our own article, and it recommends products that can earn us a commission."** | The link is *not* paid — nobody pays us for the click. The two material facts are that the destination is ours (a self-interest disclosure) and that it recommends commission-earning products |
| Educational article or hub page — beside a single link *(founder-approved 2027-01-01)* | **"This is our own article, and it includes links to products that can earn us a commission."** | The link is not paid, but the destination is ours and is monetized |
| Educational articles and hub pages — once, directly above the Related reading list *(founder-approved 2027-01-01)* | **"These are our own articles, and they include links to products that can earn us a commission."** | The same facts for a list whose links all follow immediately. Repeating the sentence on up to 20 consecutive lines would make it less likely to be read |

Calling an unpaid link "a paid link" would be its own misrepresentation, so the wording differs while the four-factor test (proximity, prominence, presentation, placement) is satisfied identically. **Single-brand reviews count as roundups** (founder decision, recorded in `Docs/article-linking-structured.md`) — a review of one brand is still a product recommendation. **So do "NMN Stack" and "NMN vs NR"** (founder decision, 2027-01-01): both explain a topic, but they also tell the reader which products to buy, and the practical test above asks about exactly that.

Technical enforcement: article selection lives in a firewalled `article-engine/` module that the scoring path cannot import (`TECH_DOCS.md` §4) — the same structural separation as `affiliate-engine/`, for the same reason. Rendering rules (updated 2026-07-24 — every outbound link in the Report now opens in a new tab, since all of them leave the app for the root domain):

| Link kind | `target` | `rel` | Disclosure |
|---|---|---|---|
| Affiliate product / bundle | `_blank` | `sponsored nofollow noopener noreferrer` | Per-link, affiliate wording |
| Roundup article | `_blank` | `noopener noreferrer` — **deliberately no `sponsored`** | Per-link, content-link wording |
| Educational article / hub | `_blank` | `noopener noreferrer` | Educational wording: per link in a finding row, once above the Related reading list |

`sponsored` marks a *paid* placement, which is why it appears on affiliate links and not on links to our own articles — the endorsement risk there is disclosed in copy, not in markup. `noopener noreferrer` accompanies every `target="_blank"` so the opened page cannot reach back through `window.opener`.

---

## 7. FTC AI-capability claims ("AI-washing")

This is a distinct, newer risk category from health-claims substantiation — it concerns claims about **what the AI itself does**, not claims about supplements.

**Governing precedent:**
- *DoNotPay (Jan. 2025 settlement):* FTC found the AI product's marketed legal-expertise claims ("trained in 200+ areas of law," "iron-clad demand letter") were not substantiated by how the system was actually built and tested.
- *IntelliVision (Jan. 2025 settlement):* FTC found bias/accuracy claims about the AI model were false relative to its actual, much smaller training dataset and testing process.

**The pattern in both:** liability attaches to the *gap* between the claimed capability and the verifiable, documented reality of the system. FTC's authority here comes from Section 5's general deceptive-practices prohibition — no AI-specific statute is required, and the agency brought roughly a dozen AI-washing cases in 2025 alone, with the enforcement posture continuing into 2026.

**Rules for this product:**
- Never say "AI-reviewed for accuracy," "AI-verified," or similar unless a real, documented human-review step actually occurred and can be shown.
- Correct framing: "Extracted from primary research by AI, then verified against source by [credentialed reviewer] before being added to our database" — this is both more defensible and, per §2, more E-E-A-T-favorable than a bare "AI-powered" claim.
- Any claim about model training, testing, or accuracy (e.g., "our model is X% accurate") must be backed by an actual, reproducible internal test — do not state precision/accuracy numbers we have not measured and logged.
- **Disclose the actual role AI plays in any user-facing report — and only that role.** This cuts both ways: overstating AI's involvement is the same category of deceptive gap as overstating its capability, and it is the error this project actually made. The earlier prescribed sentence here ("This report was generated using AI, based on our reviewed research database…") was **withdrawn on 2026-07-24 as an overclaim**: the report is not AI-generated. Three distinct things happen, and the disclosure must keep them distinct:
  1. **Scoring** — deterministic software applying the §2 formula in `TECH_DOCS.md`. No language model involved, and no language model writes report text.
  2. **Evidence database** — study data extracted from primary sources by AI, then verified against those sources by a credentialed reviewer before it can feed scoring (`TECH_DOCS.md` §3). This is the one place AI genuinely operates, and the §7 "correct framing" bullet above is the approved way to describe it.
  3. **Intake** — deterministic text-matching of the user's free-text entry, user-confirmed before scoring. **Not AI** while the heuristic extractor is the default (`TECH_DOCS.md` §1a; fact and enablement gate in §5b item 2).

  **Approved disclosure (current, as of 2026-07-24):**
  > "Your report is calculated by deterministic scoring software against our reviewed research database — it is not written by an AI language model. That database is built by extracting study data from primary sources with AI, then verifying it against those sources by a credentialed reviewer; your free-text entry is matched to compounds by deterministic text-matching, and you confirm those matches before anything is scored. This is not a substitute for professional medical advice."

  Implementation note (not a delegation of ownership): this text lives in the app as `AI_ROLE_NOTE` in `frontend/src/lib/constants.ts` and is rendered verbatim on **three** surfaces — the report (`app/report/[id]/page.tsx`), the methodology page, and the homepage. It was previously hardcoded in several places and drifted, which is how the overclaim survived. **This section remains the origin of the wording; the constant must match it, not the reverse.** Any change to what the pipeline actually does — enabling an LLM extractor, generating any report prose with a model — requires updating this section **before** the change ships, and the constant follows.

  **Second approved disclosure — INTAKE ONLY (`INTAKE_METHOD_NOTE`, current as of 2026-07-29):**
  > "We read your free-text entry and match it to compounds using automated text-matching (not an AI model). You're confirming those matches now, before anything is scored."

  **Scope — this one covers INTAKE specifically; `AI_ROLE_NOTE` above covers the pipeline as a whole.** The two texts are deliberately different and must not be collapsed into one. The Confirm screen describes only what has happened to the user's free-text entry at that moment, which is item 3 above and nothing else. The full `AI_ROLE_NOTE` would be *less* accurate on that surface, not more: it also describes deterministic scoring and AI-assisted database extraction, and at the point the user is confirming matches neither of those has happened yet. This section originates both texts; the constants must match them, not the reverse.

  Implementation: `INTAKE_METHOD_NOTE` in `frontend/src/lib/constants.ts`, character-identical to the text above, rendered on the Confirm screen (`frontend/src/components/assessment/ConfirmStep.tsx`).

  **Consolidation landed 2026-07-29.** `ConfirmStep.tsx` previously hardcoded this sentence, which made it a fourth copy sitting outside the single-sourcing the rest of this note relies on. It now imports the constant. The open item recorded here on 2026-07-29, and the standing instruction to hand-apply any AI-role edit in two places, are both retired — that instruction depended on someone remembering it, and the structure now does the job instead. Editing either text above still requires editing only its constant.

---

## 8. State AI / automated decision-making law — monitor, do not over-apply

This is the least settled area and the one most likely to change before launch. Treat this section as a watch-list, not a compliance checklist yet.

- **Colorado:** the original Colorado AI Act (SB 24-205) was **repealed before its effective date** and replaced by the Automated Decision-Making Technology Act (SB 26-189), signed May 14, 2026, effective **January 1, 2027**, with enforcement currently stayed pending litigation. The new law requires "clear and conspicuous" notice before a covered automated decision-making technology materially influences a "consequential decision" in specified domains, including health care services — and, on an adverse outcome, a plain-language explanation within 30 days plus a right to request human review.
  - **Applicability to us is genuinely unresolved.** This product doesn't gate access to treatment, insurance, coverage, or care — it's an informational/purchasing-decision tool. That likely places it outside "consequential decision" as the law's core examples (employment, lending, insurance, housing, healthcare *services*) intend, but this has not been tested and the Colorado AG's implementing rules (due by Jan. 1, 2027) may clarify scope either way.
  - **Recommended posture now:** voluntarily adopt the spirit of the disclosure requirement anyway (state plainly what role AI actually plays, per §7's approved disclosure — which for this product means saying the report is *not* model-generated, not implying that it is) since it costs nothing and pre-empts the risk if scope is later interpreted broadly.
- **California:** SB 942 (AI Transparency Act) requires disclosure of AI interaction, but only applies to generative-AI providers with 1M+ monthly users — not applicable at launch scale, worth revisiting at growth milestones.
- **General trend:** federal policy is currently deregulatory on AI (2025 rescission of the prior AI executive order), while states are filling the gap unevenly. Re-check this section at least quarterly — it is the fastest-moving part of this entire document.

---

## 9. Core claim templates

Parameterized, pre-approved sentence structures. Copy and code should draw from these rather than freehand new claim language; anything not covered here goes through the escalation path (§11).

**Dose comparison, every tier (founder-approved 2027-01-02):**
> "Your current intake of {compound} is {amount} — {percent}% {above/below} the range we compare with ({range_low}–{range_high} {unit})."
> "Your current intake of {compound} is {amount}, within the range we compare with ({range_low}–{range_high} {unit})."

- "Based on {source}" is gone. It credited the whole range to the first paper listed, which was not always where its ends came from. The row still lists and links every paper.
- Not "the range we use": it can be read as an instruction, and the §4d guard rejects it.
- The old Tier C/D sentence ("... has used doses around {amount}") is withdrawn. It inserted the user's own dose.

**Redundancy flag:**
> "You're taking {n} products that each contain {shared_ingredient}. Combined, you're spending approximately ${amount}/month on overlapping sources."

**Pathway overlap, NMN + NR only (founder-approved 2027-01-01):**
> **NMN and NR overlap**
> "Your body uses both NMN and NR to make NAD+, through the same pathway ({source_short_name}). Together they cost you about ${amount} a month. Our reviewed research includes no study of the two taken together, so we can't say whether taking both does more than taking one."

- The cost sentence is left out unless every NMN and NR product has a stated price.
- **It must never be presented as waste, and it never changes the score or the section either compound is placed in.** No reviewed source tests the two together, so "you are paying twice" would claim more than we know. §4d keeps Stop for two products of the same compound.
- The redundancy flag above may not be used for this pair. They do not contain the same ingredient.
- The last sentence becomes false the day a study of both is added. A test fails when that happens, and new wording then needs founder approval. Any other pair needs its own approved wording too.

**Creatine (founder-approved 2027-01-01; papers signed off the same day):**

The condition of its trials, shown on every creatine result (Preview, report and email), in the open and never behind a tap:
> "Most of these trials paired creatine with resistance training. Without exercise, one pooled analysis found no gain in lean mass."

Tier rationale, training and recovery:
> "Three meta-analyses of randomised trials found greater gains with creatine in most strength measures and in lean mass. These are performance and body-composition measures, so the evidence is rated moderate. The range leaves out short loading phases of about 20 g/day."

Tier rationale, healthy aging:
> "Findings are mixed. Meta-analyses of randomised trials in older adults found small gains in strength and lean mass with creatine, while a 2-year trial in 237 postmenopausal women found no gain in strength or bone density. These are performance and body-composition measures, so the evidence is rated moderate."

- "Most of" may not be dropped: 23 of the 69 trials in Kazeminasab 2025 had no exercise.
- The training sentence says lean mass and nothing wider. In the same paper, squat strength and peak power rose without training. It changes no score, waste figure or section.
- The studied range is 3–10 g a day. The top comes from a 2-year trial that averaged about 10.3 g a day (Chilibeck 2023).
- The lock is in `backend/src/db/creatine-evidence.ts`. A test checks that the app's wording matches this section.

**Magnesium (founder-approved 2027-01-01; papers signed off and live the same day):**

On every magnesium result, in the open:
> "One pooled analysis found no significant effect on blood pressure in people whose blood pressure was already normal, or in people with normal magnesium levels. If you have kidney disease, ask a physician before taking magnesium, because it can build up in the body."

Tier rationale, metabolic health:
> "Findings are mixed. Two meta-analyses of randomised trials found small average changes in blood pressure and blood sugar markers, while an older review judged the evidence weak. Most trials enrolled people with a health condition. These are markers rather than health outcomes, so the evidence is rated moderate."

- The first sentence is needed because "Keep" alone would tell a healthy reader more than the trials found. It never says where magnesium did work, because those people had a named condition and that would be a disease claim (§5).
- Approved entry: 300–500 mg elemental a day, Tier B, mixed. The largest review's authors call these outcomes "surrogate cardiometabolic biomarkers", so §4a Step 2 takes one tier off.
- Sleep is left out: two systematic reviews rate that evidence low to very low.
- The dose question and the 350 mg note are in §4g.

**Interaction flag (informational, not a warning of harm unless severity = avoid):**
> "{compound_a} and {compound_b} act on related pathways ({mechanism_note}, {source_short_name}). Consider discussing this combination with a physician."

**Evidence-tier disclosure (always appended where a tier is shown):**
> "Evidence tier: {tier}. {tier_rationale}. Last reviewed {date} by {reviewer_name}."

### Added 2026-12-31 (founder-approved the same day, §11.3)

**Nothing scored, although a reviewed compound was entered:**
> "None of the compounds we have reviewed came with a dose we could read, so nothing here is scored."

**A monthly spend range stood in for missing prices** (method: `TECH_DOCS.md` §2 Step 0):
> "Where an item has no price of its own, this score and waste estimate give it an even share of the monthly spend range you chose."

**The user answered yes to the pregnancy, medication or condition question** (pregnancy added and founder-approved 2027-01-02; §11 item 4; rendered at the top of the report whenever the answer is "yes", whatever the stack holds):
> **Talk to a physician before changing your stack**
> "You told us you are pregnant or breastfeeding, take a medication, or have a condition that could affect supplement safety. This report does not fully check your stack against any of these, so go over it with a physician before you start, stop, or change anything."

The last one is not a finding. It must not be styled as one, and it is separate from the interaction flag above, which reports two compounds in the stack.

---

## 10. Banned words and patterns

Never render, regardless of evidence tier:
- **Disease/clinical verbs directed at the user's body:** cure, treat, heal, reverse (aging/disease), prevent [disease name], diagnose, eliminate [condition]
- **Certainty language not supported by Tier A evidence:** "proven," "guaranteed," "clinically proven" (unless directly citing an RCT that used this exact compound/dose/population), "will," "always works"
- **Implied medical authority:** "doctor recommended" (unless literally true and disclosed), "clinically formulated," any suggestion the tool is practicing medicine
- **Unqualified superlatives on affiliate items:** "best," "#1," "top-rated" without a stated, published ranking methodology
- **AI-capability overclaims:** "AI-verified accurate," "medically validated by AI," "clinically trained AI" — none of these are true claims we can currently substantiate

---

## 11. Escalation path

When a new compound, claim, or user-facing sentence doesn't cleanly map to §4/§9/§10:
1. Default to the **more conservative** language tier — treat as one tier lower than the raw evidence might justify if there's genuine ambiguity.
2. Flag the specific compound/claim for human review (the same reviewer role defined in `TECH_DOCS.md` §3) before it ships.
3. Never let an AI-extraction step auto-publish a claim template that isn't already in §9 — new templates require a human sign-off and get added to this file, versioned (§12).
4. When a user's specific situation (medication interactions, existing conditions) creates any ambiguity about safety, the app defaults to "consult a physician" language rather than attempting a specific recommendation.

---

## 12. Change log

| Date | Change | Source |
|---|---|---|
| 2026-07-03 | Initial version drafted | Compiled from sources in this doc, verified live |
| 2026-07-10 | Extended §6 to cover affiliate-adjacent third-party content (roundup articles vs. educational articles); added §5a (legal/utility pages requirement) | Founder-provided content inventory; both rules were previously mis-sourced into BRAND_GUIDELINES.md/TECH_DOCS.md and are now correctly owned here |
| 2026-07-19 | Added §5b: confirmed data-practice facts for legal-page disclosures (48h anonymous retention, heuristic-only intake with LLM-enablement gate, GA treated as CCPA/CPRA "sharing" pending ad-features confirmation + functional-opt-out rule, email non-collection + planned use, DMCA agent, Delaware governing law, Reviews scope) | Founder confirmations, 2026-07-19; retention facts from `TECH_DOCS.md` §1b (PR #7) |
| 2026-07-24 | §6 extended with approved disclosure wording for **roundup-article links** ("This is our own article, and it recommends products that can earn us a commission"), distinguished from the affiliate-link sentence because a link to our own article is not itself a paid link — using the affiliate wording there would be a misrepresentation in the other direction. Records that single-brand reviews count as roundups (founder decision), that roundup links carry no `rel="sponsored"`, and that article selection is firewalled in `article-engine/` | Article-linking build, 2026-07-24; founder mapping in `Docs/article-linking-structured.md`, founder instruction on rel/disclosure treatment |
| 2026-07-24 | **§7 disclosure sentence corrected — the doc was justifying an overclaim the app had already fixed.** The prescribed "This report was generated using AI…" language was withdrawn: the report is produced by deterministic scoring software, not a language model. §7 now separates the three pipeline roles (deterministic scoring · AI extraction + credentialed human verification · deterministic, user-confirmed intake matching) and carries the approved disclosure text verbatim, with the app's `AI_ROLE_NOTE` constant bound to follow this section rather than define it. §8's Colorado posture bullet updated to match. No app copy changed — the shipped text was already accurate (PR #15); this closes the doc-vs-reality gap in the owning document | Drift found reviewing the four governing docs against the repo, 2026-07-24; founder-directed correction the same day |
| 2026-07-29 | **Added §4a: the Evidence Tier assignment rule.** Replaces per-source founder judgment, which did not scale, with a stated three-step derivation (design ceiling, outcome-proximity demotion, RCT-only replication restoration) that applies to batch 2 onward and retroactively to batch 1, because the SEI compares compounds against one another and judgment-derived and rule-derived tiers are not comparable. Records the batch-1 assignments it yields, the three that change, and one open refinement that has not been adopted. Direction of evidence is held separately from tier and may never be rendered as one. §4's tier→language mapping is unaffected; its "Definition" column still describes the pre-§4a derivation and is flagged for reconciliation when §4a is applied | Founder decision, 2026-07-29. Written down only — no tier value, schema or seed record changed; implementation and production verification tracked in `TECH_DOCS.md` §1 and `STATUS.md` |
| 2026-07-19 | §5b corrections: (1) analytics fact corrected — Google Analytics is NOT yet implemented anywhere (planned, not active); disclosure reworded to current-reality + planned addition, with the functional-opt-out/same-change rule now binding at GA's future tagging; (2) added §5b.5a — `support@thrivetrilogy.com` confirmed as the single contact address for everything (general + DMCA), `hello@` placeholder removed | Founder corrections, 2026-07-19 |
| 2026-12-31 | §4e extended: no score or waste figure where nothing is scored, and unrecognized items count among the compounds entered. §9 gains three **founder-approved** sentences (nothing scored with a reviewed compound present; monthly range used for missing prices; talk to a physician after a "yes" on the medication question) | Five-bug fix, 2026-12-31. The report showed 0/100 for unreviewed stacks, and the medication answer never reached it |
| 2027-01-01 | §4f selection corrected: "every dose … sits inside the range" now depends on the doses themselves, not on whether dosing bound the score. No sentence reworded | Bug fix approved by the founder 2027-01-01. Reproduced with NMN 200 mg + berberine 1000 mg |
| 2027-01-01 | §4f wording: "Every dose you entered" is now "Every dose we scored" in the two sentences that use it, and "every compound is at Evidence Tier A" is now "every compound we scored is at Evidence Tier A". All four approved sentences are now listed in §4f | Founder approval, 2027-01-01. The old wording also covered doses that were never compared and compounds that have no tier |
| 2027-01-01 | **§6 corrected: educational articles are disclosed, not exempt.** They carry affiliate links, so "these recommend no product" (report) and "carry no commission" (Affiliate Disclosure page) were false. Two **founder-approved** disclosure sentences added | All 16 articles and 4 hub pages checked live, 2027-01-01 |
| 2027-01-01 | **§5b item 4 rewritten: report email built.** The email screen that stood in front of the report promised to send it and did nothing. It is gone; the report opens directly and offers an optional copy. Names MailerSend and MailerLite, and states what each receives | Founder decision, 2027-01-01 ("Build the email"). Privacy Policy text approved by the founder the same day |
| 2027-01-01 | §5b item 4: the misuse count now covers all requests, not only report emails. Privacy Policy sentence updated to match, **approved by the founder the same day** | Security update, 2027-01-01 |
| 2027-01-01 | §6: "NMN Stack" and "NMN vs NR" reclassified from educational to roundup, so they appear only in the Start section with the roundup disclosure | Founder decision, 2027-01-01. Both recommend specific products |
| 2027-01-01 | **§4a: trials must have measured the same outcome before they can restore a tier.** Settles the refinement left open on 2026-07-29 | Founder approval, 2027-01-01 (creatine review). No existing tier changes |
| 2027-01-01 | §5b items 1 and 2 corrected, 4a and 4b added: deletion happens at the next sweep, hosting companies are third parties, and the operator and the companies are named. Legal page wording **approved by the founder the same day**. Not reviewed by a lawyer | Legal page review, 2027-01-01 |
| 2027-01-01 | **Added §4h: nutrients with no added benefit found.** Takes vitamin D3 out of §4d's Stop rule. Rule and wording **approved by the founder the same day** | Vitamin D3 preparation, 2027-01-01. Massé 2026, Zhang 2019 (corrected 2020), Manson 2019 |
| 2027-01-02 | New §4i: safety notes for high doses, pregnancy, medicines and the liver. §6: products only for compounds in the stack, and none under Stop, too high, or with a caution that applies. §5b: the lifestyle and "what matters most" questions are gone. Wording founder-approved | Audit of the live app, step 2 |
| 2027-01-02 | §4d: products of one compound are added up before anything is called a duplicate. §4b: an uncertain match needs a yes. §4: short tier definitions for the methodology page. Wording founder-approved | Audit of the live app, step 1 |
| 2027-01-02 | §4b, §4d, §4f, §9: the range is called ours, a dose that a reviewed study used is not waste, and every dose is per day. Wording **approved by the founder the same day** | Found on the live app: NR 2000 mg was "above the range used in human research" beside a cited trial at 2000 mg |
| 2027-01-01 | §4d: the Adjust and Keep descriptions now speak only of the dose. They said "The right compound … Worth keeping" and "supported by evidence" above compounds recorded as mixed | Founder approval, 2027-01-01. Live for NR and resveratrol before this |
| 2027-01-01 | §9 gains the magnesium context sentence and tier rationale | Founder approval, 2027-01-01. Argeros 2025, Mohammadi 2026, Dickinson 2006 |
| 2027-01-01 | **Added §4g: mineral doses.** A magnesium dose is compared with studies only when the user says it counts the magnesium itself. All wording founder-approved | Founder approval, 2027-01-01. 21 CFR 101.36; NIH Office of Dietary Supplements |
| 2027-01-01 | §5: papers in a report are named by authors, journal and year with a link, never by title | Sources fix, 2027-01-01. Reports had shown internal ID codes and a registry page that does not exist |
| 2027-01-01 | §9 gains the creatine training sentence and two tier rationales. The first approved version of the sentence said "These trials"; corrected to "Most of these trials" the same day, before anyone saw it | Founder approval, 2027-01-01. Kazeminasab 2025 |
| 2027-01-01 | §9 gains the NMN + NR pathway-overlap finding, with its limits | Founder approval, 2027-01-01. Evidence: the reviewed `redundant_pathway` record (Covarrubias 2021) |

*Re-verify §8 (state AI law) at minimum quarterly. Re-verify §3 and §6 (FTC guidance) upon any FTC guidance update or enforcement action involving a comparable health-app/comparison-site business model.*

---

## Sources referenced (primary, verified July 3, 2026)

- Google Search Quality Rater Guidelines (Sept. 11, 2025 revision) — guidelines.raterhub.com
- Google "Creating Helpful, Reliable, People-First Content" — developers.google.com/search
- FTC Health Products Compliance Guidance (Dec. 20, 2022) — ftc.gov/business-guidance/resources/health-products-compliance-guidance
- FTC's Endorsement Guides: What People Are Asking — ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking
- 16 CFR Part 255 (Endorsement Guides) — ecfr.gov
- 21 CFR 101.93 (Structure/Function claims) — ecfr.gov / law.cornell.edu
- FDA Small Entity Compliance Guide on Structure/Function Claims — fda.gov
- FDA Letter to Dietary Supplement Industry on the DSHEA Disclaimer (Dec. 2025) — fda.gov
- FTC AI-washing enforcement summary (DoNotPay, IntelliVision) — lathropgpm.com
- Colorado SB 26-189 (Automated Decision-Making Technology Act) analysis — ropesgray.com, techtimes.com, troutmanprivacy.com
