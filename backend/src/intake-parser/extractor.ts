// Free-text → candidate extraction (TECH_DOCS §1a). Two implementations of `Extractor`:
//
//  1. HeuristicExtractor — deterministic regex/keyword parsing. No network, no secrets, so
//     the module is fully testable and runnable without an LLM key. Used as the default and
//     as a graceful fallback.
//  2. LlmExtractor — the production path: an injected `complete()` function (any provider,
//     e.g. an Anthropic client wired at the API/config layer) turns free text into the same
//     RawCandidate JSON. The concrete provider is an integration decision left to the caller
//     (FLAGGED: the prompt specifies "an LLM call" but not which model/provider).
//
// Compliance: nothing here emits user-facing claim text; it only produces structured data.
import type { CompoundRef, Extractor, RawCandidate, DeliveryFormat } from './types.js';
import { normalizeUnit } from './units.js';
import { commasInNumbers, nameGuess, namesSomething, readable } from './line-text.js';
import { readDailyDose } from './daily-dose.js';
import { splitJoined, type EntryPart } from './joined.js';
import { MAX_MONTHLY_DOLLARS } from '../shared/input-limits.js';

const DELIVERY_KEYWORDS: Array<[RegExp, DeliveryFormat]> = [
  [/liposom/i, 'liposomal'],
  [/sublingual|under the tongue/i, 'sublingual'],
  [/inject|subcutaneous|\bsub-?q\b/i, 'injectable'],
  [/powder|scoop/i, 'powder'],
  [/capsule|cap\b|tablet|tab\b|softgel|pill/i, 'standard_capsule'],
];

// A price like "$45", "$45/mo", "about $45".
const PRICE_RE = /\$\s?(\d+(?:\.\d+)?)/;

export class HeuristicExtractor implements Extractor {
  async extract(text: string, compounds: CompoundRef[] = []): Promise<RawCandidate[]> {
    return this.segment(text)
      .flatMap((segment) => splitJoined(segment, compounds))
      .map((part) => this.parseLine(part));
  }

  // One segment per compound. Users separate compounds by newlines OR by commas/semicolons on
  // a single line ("NMN 500mg, Berberine 500mg, TMG 500"). Splitting on newlines alone (the old
  // behavior) collapsed a comma-separated stack into a single segment, matched only the first
  // compound, and silently dropped the rest — the reported bug. So split on newlines,
  // semicolons, and commas, with two guards that keep the split from mangling normal input:
  //   • a comma inside parentheses never splits — brand/format notes like
  //     "(Renue by Science, sublingual)" stay intact; and
  //   • a fragment that only qualifies or comments on the previous compound (a dose/format/
  //     frequency with no name of its own — "1 scoop", "5000 IU", "at night" — OR a free-text
  //     note whose only words are filler/uncertainty — "not sure of the dose") is merged back
  //     into it, so we neither emit a nameless candidate, over-split "Vitamin D, 5000 IU", nor
  //     surface commentary as a spurious "Not recognized" row.
  // A fragment with any plausible name word of its own (e.g. "quercetin", "Vitamin D", "NR")
  // is NEVER merged — it stays a flagged item so a real-but-unrecognized compound is never
  // silently dropped. Bias throughout is toward surfacing.
  private segment(text: string): string[] {
    const rawParts: string[] = [];
    let buf = '';
    let parenDepth = 0;
    // Tracked by position rather than by rewriting the text, so each segment — and therefore
    // `rawText`, which the Confirm screen quotes back as "You typed: …" — keeps what the user typed.
    const separatorCommas = commasInNumbers(text);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      const isTopLevelDelimiter =
        parenDepth === 0 &&
        ((ch === ',' && !separatorCommas.has(i)) || ch === ';' || ch === '\n' || ch === '\r');
      if (isTopLevelDelimiter) {
        const trimmed = buf.trim();
        if (trimmed) rawParts.push(trimmed);
        buf = '';
      } else {
        buf += ch;
      }
    }
    const tail = buf.trim();
    if (tail) rawParts.push(tail);

    const segments: string[] = [];
    for (const part of rawParts) {
      if (segments.length > 0 && !namesSomething(readable(part).text)) {
        segments[segments.length - 1] += ` ${part}`;
      } else {
        segments.push(part);
      }
    }
    return segments;
  }

  private parseLine({ text: rawText, sharedDose, lookup }: EntryPart): RawCandidate {
    const line = readable(rawText).text;
    const read = readDailyDose(rawText);
    const doseUnclear = read.unclear || sharedDose;

    let monthlyPrice: number | null = null;
    const priceMatch = line.match(PRICE_RE);
    if (priceMatch && Number(priceMatch[1]) <= MAX_MONTHLY_DOLLARS) monthlyPrice = Number(priceMatch[1]);

    let deliveryFormat: DeliveryFormat | null = null;
    for (const [re, format] of DELIVERY_KEYWORDS) {
      if (re.test(line)) {
        deliveryFormat = format;
        break;
      }
    }

    return {
      rawText,
      nameGuess: nameGuess(lookup ? readable(lookup).text : line),
      dose: doseUnclear ? null : read.dose,
      unitlessAmount: doseUnclear ? null : read.unitlessAmount,
      doseUnclear,
      deliveryFormat,
      monthlyPrice,
    };
  }
}

/** Signature for an injected LLM completion (provider-agnostic). */
export type Complete = (prompt: string) => Promise<string>;

export const EXTRACTION_PROMPT_PREFIX = [
  'Extract each supplement or compound the user lists from the text below.',
  'Return ONLY a JSON array; each element: {"rawText","nameGuess","dose":{"amount","unit"}|null,',
  '"unitlessAmount":number|null,',
  '"deliveryFormat":("standard_capsule"|"liposomal"|"sublingual"|"powder"|"injectable")|null,',
  '"monthlyPrice":number|null}. Do not infer values that are not present.',
  'If the user gave a number with no unit, put it in unitlessAmount and set dose to null.',
  'Never guess a unit. Text:',
].join(' ');

export class LlmExtractor implements Extractor {
  constructor(
    private readonly complete: Complete,
    private readonly fallback: Extractor = new HeuristicExtractor(),
  ) {}

  async extract(text: string): Promise<RawCandidate[]> {
    try {
      const raw = await this.complete(`${EXTRACTION_PROMPT_PREFIX}\n${text}`);
      const parsed = JSON.parse(extractJsonArray(raw)) as RawCandidate[];
      if (!Array.isArray(parsed)) throw new Error('LLM did not return an array');
      return parsed.map(normalizeCandidate);
    } catch {
      // On any LLM/parse failure, degrade to deterministic extraction rather than error out.
      return this.fallback.extract(text);
    }
  }
}

function extractJsonArray(s: string): string {
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  return start >= 0 && end > start ? s.slice(start, end + 1) : '[]';
}

function normalizeCandidate(c: RawCandidate): RawCandidate {
  // An amount whose unit the model omitted or invented is NOT a dose. This used to read
  // `String(c.dose.unit ?? 'mg')` — a global mg fallback in the parser, the exact thing
  // CLAIMS_COMPLIANCE §4b forbids, and unreviewable because it happened inside a JSON
  // normalizer. Such an amount is now demoted to `unitlessAmount`, where it can only become a
  // dose via the matched compound's stored default_unit, and only with the inference disclosed.
  const amount = typeof c.dose?.amount === 'number' ? c.dose.amount : null;
  const unit = normalizeUnit(c.dose?.unit);
  const bare = typeof c.unitlessAmount === 'number' ? c.unitlessAmount : null;

  return {
    rawText: String(c.rawText ?? ''),
    nameGuess: String(c.nameGuess ?? ''),
    dose: amount != null && unit != null ? { amount, unit } : null,
    unitlessAmount: amount != null && unit == null ? amount : bare,
    deliveryFormat: c.deliveryFormat ?? null,
    monthlyPrice: typeof c.monthlyPrice === 'number' ? c.monthlyPrice : null,
  };
}
