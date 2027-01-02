// Two products written as one entry: "NMN 500mg and resveratrol 500mg", "D3/K2", "NMN 500mg TMG 1g".
//
// Commas and new lines are handled before this. Everything else used to stay one entry: the first
// product was matched and the rest disappeared, with the whole line quoted back under "Recognized".
//
// The registry decides, because the same words join two products ("zinc and copper") and sit inside one
// ("fish oil EPA/DHA", "morning and night"). Two names for the SAME compound are never split.
import { matchCompound } from './matcher.js';
import { DOSE_SOURCE, PRICE, nameGuess, namesSomething, readable } from './line-text.js';
import type { CompoundRef } from './types.js';

export interface EntryPart {
  text: string;
  /** One dose was given for the whole combination, so it belongs to none of its parts. */
  sharedDose: boolean;
  /** What to look up when the text leaves half the name to its neighbour: the "D" of "vitamins C and D". */
  lookup?: string;
}

// "NAD+" ends in a plus of its own. "vit." and "approx." end in a full stop of their own.
const JOIN =
  /\s+(?:and|plus)\s+|\s*&\s*|\s+w(?:ith|\/)?\s+|\s+\+\s+|(?<!\bNAD)\+(?=\s*[a-z])|\s*\/\s*|(?<=[a-z\d)])(?<!\b(?:vit|approx|no|st|dr))\.\s+(?=\S)/gi;
const BARE_LETTER = /^\s*[abcdek]\d{0,2}(?![a-z0-9])/i;
/** A name this long is a sentence. Looking it up would cost time and match nothing. */
const MAX_NAME = 120;

/** Same length, so positions still fit. Nothing inside brackets or a price ("$45/mo") separates products. */
const withoutNotes = (text: string) =>
  text.replace(/\([^)]*\)/g, (m) => 'x'.repeat(m.length)).replace(PRICE, (m) => 'x'.repeat(m.length));

type Match = ReturnType<typeof matchCompound> | null;

export function splitJoined(entry: string, compounds: CompoundRef[]): EntryPart[] {
  const look = (text: string): Match => {
    const name = text.length > 400 ? '' : nameGuess(readable(text).text);
    return name && name.length <= MAX_NAME ? matchCompound(name, compounds) : null;
  };
  const sure = (m: Match) => m?.confidence === 'high';
  const same = (a: Match, b: Match) => a?.compound != null && a.compound === b?.compound;

  const masked = withoutNotes(entry);
  const parts: Array<{ text: string; match: Match; join: string; lookup?: string }> = [];
  const add = (text: string, join: string) => {
    const last = parts.at(-1);
    if (last && /\bvitamine?s?\b/i.test(last.lookup ?? last.text) && BARE_LETTER.test(text)) {
      const lookup = `vitamin ${text.trim()}`;
      parts.push({ text, match: look(lookup), join, lookup });
      return;
    }
    const match = look(text);
    if (last) {
      const separate =
        namesSomething(readable(text).text) &&
        namesSomething(readable(last.text).text) &&
        !same(last.match, match) &&
        (/^\s+w/i.test(join) ? sure(last.match) && sure(match) : sure(last.match) || sure(match));
      if (!separate) {
        last.text += join + text;
        last.match = look(last.text);
        return;
      }
    }
    parts.push({ text, match, join });
  };

  let from = 0;
  let join = '';
  for (const m of masked.matchAll(JOIN)) {
    if (!entry.slice(from, m.index).trim()) continue;
    add(entry.slice(from, m.index), join);
    join = m[0];
    from = m.index + m[0].length;
  }
  add(entry.slice(from), join);

  const separated = parts.flatMap((p, i) =>
    splitAtDoses(p.text, look).map((text, j) => ({ text: text.trim(), join: j === 0 && i > 0 ? p.join : '', lookup: j === 0 ? p.lookup : undefined })),
  );
  return separated.map(({ text, join: before, lookup }, i) => {
    // "D3/K2 5000 IU", "D3 + K2 5000 IU", "NMN with TMG 500/500": whose dose is it?
    const shares = (left: number) => {
      const right = separated[left + 1];
      return right != null && /^\s*(?:\/|\+|w)/i.test(right.join) && !/\d/.test(withoutName(separated[left].text)) && /\d/.test(withoutName(right.text));
    };
    return { text, sharedDose: shares(i) || (before !== '' && shares(i - 1)), lookup };
  });
}

/** Digits that are part of a name ("D3", "Omega-3") are not a dose. */
const withoutName = (text: string) => readable(text).text.replace(/[a-z]+-?\d+/gi, ' ').replace(/\$\s?\d+/g, ' ');

/** "NMN 500mg TMG 1000mg creatine 5g": no joining word at all, only a new name after each dose. */
function splitAtDoses(part: string, look: (text: string) => Match): string[] {
  const masked = withoutNotes(part);
  const doses = [...masked.matchAll(new RegExp(`${DOSE_SOURCE}|(?<![\\w.,/-])\\d{2,}(?![\\w.,/-])`, 'gi'))].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
    hasUnit: m[2] != null,
  }));
  if (doses.length === 0 || doses.length > 150) return [part];
  const doseFirst = !namesSomething(part.slice(0, doses[0].start));

  const out: string[] = [];
  let from = 0;
  for (const [i, dose] of doses.entries()) {
    const next = doses[i + 1];
    const between = part.slice(dose.end, next?.start ?? part.length);
    if (!namesSomething(between)) continue;
    const sofar = look(part.slice(from, dose.end));
    const found = look(between);
    if (doseFirst) {
      if (next?.hasUnit && dose.hasUnit && namesSomething(part.slice(next.end, doses[i + 2]?.start ?? part.length))) {
        out.push(part.slice(from, next.start));
        from = next.start;
      }
      continue;
    }
    if (sofar?.compound != null && sofar.compound === found?.compound) continue;
    // With a unit on both sides, any other name is another product, known or not. Without, only a known one is.
    if ((next?.hasUnit && dose.hasUnit) || found?.confidence === 'high') {
      out.push(part.slice(from, dose.end));
      from = dose.end;
    }
  }
  out.push(part.slice(from));
  return out.map((t) => t.replace(/^\s*(?:and|plus|with|w|&|\+|\/)\s+/i, '')).filter((t) => t.trim());
}
