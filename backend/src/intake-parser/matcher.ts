// Match a free-text name guess against the reviewed compound registry
// (compounds.canonical_name / aliases), producing a confidence. Deterministic and
// dependency-free so it is fully testable.
import type { CompoundRef, MatchConfidence } from './types.js';

// Confidence thresholds (0–1 similarity). Above HIGH → auto-accept as recognized; between
// LOW and HIGH → surfaced for user confirmation; below LOW → unmatched. Named constants so
// the "reasonable threshold" (TECH_DOCS §1a) is one edit, not scattered magic numbers.
export const HIGH_CONFIDENCE_THRESHOLD = 0.9;
export const LOW_CONFIDENCE_THRESHOLD = 0.55;

/**
 * Score for a guess that is only PART of a label ("nicotinamide" within "nicotinamide
 * mononucleotide", "calcium" within "calcium alpha-ketoglutarate"). Deliberately between the two
 * thresholds: the guess is shown on the Confirm screen, never auto-accepted. In chemistry the
 * missing word is usually the one that says which molecule it is, so a partial name is evidence
 * of a family, not an identification.
 *
 * Until 2026-12-31 this scored the same 0.95 as the reverse case (a full label inside a longer
 * guess, "NMN sublingual"), so "nicotinamide" was accepted as NMN with high confidence.
 */
export const PARTIAL_NAME_SIMILARITY = 0.85;

/**
 * Inputs that name more than one real product and must never auto-accept, however well they
 * score. A match here is demoted from `high` to `low`, which routes it to the Confirm screen's
 * "not sure about this match" badge with the best guess still shown — the user confirms or
 * corrects it. It is deliberately NOT demoted to `unmatched`: that reproduces the "Not
 * recognized" dead end PR #30 was written to remove.
 *
 * WHY A LIST AND NOT AN ABSENT ALIAS. Leaving the string out of `aliases` does nothing —
 * measured, not assumed. With `ALA` and `AKG` declared nowhere, the real matcher still returned
 *   ALA -> Alpha-lipoic acid  0.950 high   (via the "R-ALA" alias)
 *   AKG -> Ca-AKG             0.950 high   (via the canonical name itself)
 * because fuzzy similarity reaches them anyway. Omission is inert; only an explicit rule works.
 * (Since 2026-12-31 both also fall under PARTIAL_NAME_SIMILARITY. They stay listed because that
 * protection vanishes the moment someone adds either string as an alias, and this one does not.)
 *
 * Entries, and why each is here:
 *   ala          — alpha-lipoic acid vs alpha-linolenic acid. Different molecules.
 *   akg          — free alpha-ketoglutaric acid vs calcium alpha-ketoglutarate. Different
 *                  products with different evidence; scoring free AKG against Ca-AKG's studied
 *                  range would be a dosing error, not a labelling nicety.
 *   betaine hcl  — a digestive acid, not TMG. Pre-existing: TMG has carried a `Betaine` alias
 *                  since batch 1, so "betaine HCl" resolved to TMG at 0.950 high.
 *
 * Compared against the NORMALIZED input, so casing and punctuation do not matter.
 */
export const AMBIGUOUS_INPUTS: ReadonlySet<string> = new Set(['ala', 'akg', 'betaine hcl']);

/**
 * Inputs that name ONE specific compound which the registry does not hold, and which fuzzy
 * matching would otherwise hand to a neighbour. These are not ambiguous, so offering a guess is
 * not a prompt to clarify — it is a wrong answer the user has to notice. They resolve to
 * `unmatched`, which is simply true.
 *
 *   nicotinamide, niacinamide, niacin, nicotinic acid — vitamin B3 forms. Reached NMN and NR,
 *                    which are different molecules with their own studied ranges.
 *   calcium        — the mineral. Reached Ca-AKG.
 *   folic acid     — reached Alpha-lipoic acid.
 *   carnosine      — reached Creatine.
 *   dhea           — a hormone. Reached Omega-3 through the "DHA" alias.
 *   vitamin e      — with the D, B and K vitamins ruled out by their codes, the next nearest
 *                    label was "betaine", so it reached TMG.
 *
 * The second block was found on 2027-01-02 by running common supplement names through the matcher:
 * beta-alanine came back as TMG, and a visitor was told to stop the TMG they really take. Biotin came back
 * as Fisetin, thiamine as L-theanine, lysine as Glycine.
 *
 * When one of these is added to the registry, REMOVE it here in the same change: an exact label
 * match is checked first, so it would still resolve, but the entry would then be misleading.
 */
export const NOT_IN_REGISTRY: ReadonlySet<string> = new Set([
  'nicotinamide',
  'niacinamide',
  'niacin',
  'nicotinic acid',
  'calcium',
  'folic acid',
  'carnosine',
  'dhea',
  'vitamin e',
  'beta alanine', 'l citrulline', 'citrulline', 'l tyrosine', 'l arginine', 'l glutamine', 'glutamine',
  'carnitine', 'l lysine', 'lysine', 'leucine', 'eaa', 'cystine', 'cysteine', 'methionine',
  'casein', 'biotin', 'thiamine', 'pantothenic acid', 'methylfolate', 'folinic acid',
  'calcium citrate', 'strontium', 'zeaxanthin', 'grape seed extract', 'nicotine',
  'dihydroberberine', 'nadh', 'nrh', 'theacrine', 'uridine',
]);

export interface MatchResult {
  compound: CompoundRef | null;
  confidence: MatchConfidence;
  similarity: number;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9+\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Best match for a name guess across all compounds' canonical name + aliases. */
export function matchCompound(nameGuess: string, compounds: CompoundRef[]): MatchResult {
  const guess = normalize(nameGuess);
  if (!guess) return { compound: null, confidence: 'unmatched', similarity: 0 };

  let best: CompoundRef | null = null;
  let bestSim = 0;

  for (const compound of compounds) {
    const labels = [compound.canonicalName, ...compound.aliases].map(normalize).filter(Boolean);
    for (const label of labels) {
      const sim = similarity(guess, label);
      if (sim > bestSim) {
        bestSim = sim;
        best = compound;
      }
    }
  }

  // Names a compound we do not hold. Checked after scoring so an exact label always wins.
  if (NOT_IN_REGISTRY.has(guess) && bestSim < 1) {
    return { compound: null, confidence: 'unmatched', similarity: bestSim };
  }

  // An ambiguous input never auto-accepts. The guess survives so the Confirm screen can show
  // it; only the confidence is capped. Applied before the thresholds so no ordering of them
  // can route around it.
  if (AMBIGUOUS_INPUTS.has(guess) && bestSim >= LOW_CONFIDENCE_THRESHOLD) {
    return { compound: best, confidence: 'low', similarity: bestSim };
  }

  if (bestSim >= HIGH_CONFIDENCE_THRESHOLD) return { compound: best, confidence: 'high', similarity: bestSim };
  if (bestSim >= LOW_CONFIDENCE_THRESHOLD) return { compound: best, confidence: 'low', similarity: bestSim };
  return { compound: null, confidence: 'unmatched', similarity: bestSim };
}

/**
 * Similarity in [0,1] of a user's guess to one registry label. Rewards a whole label appearing
 * inside the guess and otherwise falls back to a normalized edit-distance ratio, so
 * "tru niagen 300" still resolves to an "NR" alias and typos like "berberine"/"berberin"
 * stay close.
 *
 * NOT SYMMETRIC, on purpose: extra words around a full label are qualifiers ("NMN sublingual"),
 * while a guess that covers only some of the label's words has left out part of the name.
 */
export function similarity(guess: string, label: string): number {
  // Spacing is not identity: "coq 10", "omega3" and "mk7" are the registry's own names.
  if (guess.replace(/ /g, '') === label.replace(/ /g, '')) return 1;
  const guessTokens = new Set(guess.split(' '));
  const labelTokens = new Set(label.split(' '));

  const codes = compareCodes(guessTokens, labelTokens);
  if (codes === 'conflict') return 0;

  if (containsAllTokens(guessTokens, labelTokens)) return 0.95;
  if (containsAllTokens(labelTokens, guessTokens)) {
    // "b12" leaves out only the word "vitamin"; the code is the part that identifies it.
    return codes === 'same' ? 0.95 : PARTIAL_NAME_SIMILARITY;
  }

  // Token overlap (Jaccard) blended with best per-token edit ratio.
  const overlap = jaccard(guessTokens, labelTokens);
  const editRatio = editSimilarity(guess, label);
  const sim = Math.max(overlap, editRatio);
  // "vitamin k" is one character from "vitamin k2" but does not say K1 or K2.
  return codes === 'incomplete' ? Math.min(sim, PARTIAL_NAME_SIMILARITY) : sim;
}

interface Code {
  letters: string;
  digits: string;
}

/** The letter and number of a short code — "b12" → b, 12; "d" → d; "3" → 3 — or null. */
function parseCode(token: string): Code | null {
  const m = /^(?:([a-z]{1,3})?(\d+)|([a-z]))$/.exec(token);
  return m ? { letters: m[1] ?? m[3] ?? '', digits: m[2] ?? '' } : null;
}

/**
 * How the short codes in two names relate.
 *
 * In "vitamin b3" and "vitamin d3" the code IS the identity and everything else is shared, but
 * edit distance sees one changed character in ten and scores 0.9 — high confidence, wrong
 * vitamin. So a code is compared as a whole, never by how many of its characters agree.
 *
 *   same       — a letter-and-number code appears in both ("b12", "vitamin b12").
 *   incomplete — they could be the same but one leaves a half out ("vitamin k", "vitamin k2").
 *   conflict   — no pair of codes can refer to the same thing ("b3", "d3").
 *   none       — at least one name has no code, so codes say nothing either way.
 */
function compareCodes(a: Set<string>, b: Set<string>): 'same' | 'incomplete' | 'conflict' | 'none' {
  const codesOf = (tokens: Set<string>) =>
    [...tokens].map(parseCode).filter((c): c is Code => c != null);
  const aCodes = codesOf(a);
  const bCodes = codesOf(b);
  if (aCodes.length === 0 || bCodes.length === 0) return 'none';

  const pairs = aCodes.flatMap((x) => bCodes.map((y) => [x, y] as const));
  const equal = pairs.filter(([x, y]) => x.letters === y.letters && x.digits === y.digits);
  if (equal.some(([x]) => x.letters !== '' && x.digits !== '')) return 'same';
  // A shared lone letter or number ("l theanine" / "l tyrosine") is not an identity.
  if (equal.length > 0) return 'none';

  const agree = (x: string, y: string) => x === '' || y === '' || x === y;
  const compatible = pairs.some(([x, y]) => agree(x.letters, y.letters) && agree(x.digits, y.digits));
  return compatible ? 'incomplete' : 'conflict';
}

function containsAllTokens(container: Set<string>, needed: Set<string>): boolean {
  if (needed.size === 0) return false;
  for (const t of needed) if (!container.has(t)) return false;
  return true;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  const inter = [...a].filter((t) => b.has(t)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : inter / union;
}

function editSimilarity(a: string, b: string): number {
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : 1 - dist / maxLen;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}
