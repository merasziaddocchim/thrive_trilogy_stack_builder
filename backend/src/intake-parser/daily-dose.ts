// What one line says the person takes PER DAY.
//
// Studied ranges are per day, so "500 mg" means nothing until we know how often. Until 2027-01-02 the
// number was used as it stood unless the line said "2x" or "three times": "500 mg 3 times a day" was
// scored as 500 mg, and the report then told that person their dose was too low.
//
// Where the text can be read in two ways the answer is `unclear`, and the user is asked. A wrong dose
// looks exactly like a right one on the screen; a question does not.
import { MAX_DOSE_AMOUNT } from '../shared/input-limits.js';
import { readUnit, type KnownUnit } from './units.js';
import {
  COUNT_NOUN_SOURCE,
  COUNT_SOURCE,
  DOSE_SOURCE,
  NUMBER_SOURCE as N,
  readable,
  toNumber,
  withoutOtherNumbers,
  withoutPrices,
  withoutTiming,
} from './line-text.js';

export interface DailyDose {
  dose: { amount: number; unit: KnownUnit } | null;
  /** A number with no unit. Only the matched compound's own default unit may turn it into a dose (§4b). */
  unitlessAmount: number | null;
  unclear: boolean;
}

const NOTHING: DailyDose = { dose: null, unitlessAmount: null, unclear: false };
const UNCLEAR: DailyDose = { dose: null, unitlessAmount: null, unclear: true };

/** Above this, a count is the size of the bottle ("TMG 500 mg, 90 capsules"), not what is taken. */
const MAX_TAKEN = 12;
/** Stands in for the dose, so that its own digits are not read as "3 times". */
const MARK = '§';

const re = (source: string, flags = 'i') => new RegExp(source, flags);
const DAILY_AFTER_DOSE = re(String.raw`${MARK}\s*(?:\/|per\s+|an?\s+|each\s+|every\s+)?\s*(?:day|daily|d)\b`);
const TOTAL = /\b(?:total|altogether|split|divided|spread)\b/i;
const NO_FIXED_AMOUNT = /\b(?:as\s+needed|when\s+needed|if\s+needed|sometimes|occasionally|on\s+and\s+off|cycl(?:e|ed|es|ing)|biweekly|bi-weekly)\b/i;
const MEALS = /\b(?:(?:each|every|per)\s+meal|(?:with|before|after)\s+(?:my\s+|all\s+)?meals)\b/i;
/** How long it is taken for, which says nothing about a day: "for a week", "for 5 days". */
const DURATION = re(String.raw`\bfor\s+(?:an?|the|${N})?\s*(?:days?|weeks?|months?|years?)\b`, 'gi');
const WEEKDAY = /\b(?:mon|tues?|wed|thurs?|fri|sat|sun)(?:days?|nesdays?|urdays?)?\b/i;
const DAY_PARTS = [
  /\b(?:mornings?|breakfast)\b|\bam\b(?=\s*(?:\/|and|&|\+|,)\s*pm\b)|\d\s*a\.?m\b/i,
  /\b(?:noon|midday|lunch|afternoons?)\b/i,
  /\b(?:nights?|evenings?|dinner|supper|bed|bedtime|pm)\b|\d\s*p\.?m\b/i,
];

/** Days between doses is less than daily: what fraction of a day's dose one dose is. Null: cannot tell. */
function perDayShare(text: string): number | null {
  if (WEEKDAY.test(text)) return null;
  const inMonth = re(String.raw`\b(${N})\s*days?\s*(?:\/|(?:an?|per|each|every|out\s+of\s+the)\s+)\s*month\b`).exec(text);
  if (inMonth) return toNumber(inMonth[1]) / 30;
  const days = re(String.raw`\b(${N})\s*days?\s*(?:\/|(?:an?|per|each|every|out\s+of\s+the)\s+)\s*w(?:ee)?k\b`).exec(text);
  if (days) return toNumber(days[1]) <= 7 ? toNumber(days[1]) / 7 : null;
  if (/\bweekdays\b/i.test(text)) return 5 / 7;
  if (/\b(?:every\s+(?:other|second|2nd)\s+day|alternate\s+days?|eod)\b/i.test(text)) return 1 / 2;
  const every = re(String.raw`\bevery\s+(${N})(?:st|nd|rd|th)?\s+(day|week)s?\b`).exec(text);
  if (every) return 1 / (toNumber(every[1]) * (every[2].toLowerCase() === 'week' ? 7 : 1));
  if (/\b(?:fortnight(?:ly)?|every\s+other\s+week)\b/i.test(text)) return 1 / 14;
  if (/\bweekly\b|(?:\/|\b(?:an?|per|each|every)\s|(?:x|times)\s?)\s*w(?:ee)?k\b/i.test(text)) return 1 / 7;
  if (/\b(?:bottle|tub|jar|bag|lasts?|supply)\b/i.test(text)) return 1;
  if (/\bmonthly\b|(?:\/|\b(?:an?|per|each|every)\s)\s*month\b/i.test(text)) return 1 / 30;
  return 1;
}

/** Every "3 times", "twice" or "every 8 hours" in the text, as a number of times a day. */
function statedTimes(text: string): Set<number> {
  const said = new Set<number>();
  for (const m of text.matchAll(re(String.raw`\b(${N})\s*(?:x(?=d\b|day|daily|w)|(?:x|×|times?)(?![a-z0-9]))`, 'gi'))) said.add(toNumber(m[1]));
  // "2/day", "take 3 a day"
  for (const m of text.matchAll(re(String.raw`(?<![\d.])(\d{1,2}|${N})\s*(?:\/|per\s+|an?\s+)\s*(?:day|d)\b`, 'gi'))) said.add(toNumber(m[1]));
  for (const [pattern, n] of [[/\bonce\b|\bqd\b/i, 1], [/\btwice\b|\bb\.?i\.?d\b/i, 2], [/\bthrice\b|\bt\.?i\.?d\b/i, 3], [/\bq\.?i\.?d\b/i, 4]] as const) {
    if (pattern.test(text)) said.add(n);
  }
  const hours = re(String.raw`\bevery\s+(${N})\s*(?:hours?|hrs?|h)\b`).exec(text);
  if (hours) said.add(24 / toNumber(hours[1]));
  return said;
}

/** How many times on the days it is taken. 1 when the text does not say; null when it cannot be told. */
function timesADay(text: string, said: Set<number>): number | null {
  if (said.size > 1) return null;
  const [stated] = said;
  if (stated != null) return Number.isInteger(stated) && stated >= 1 && stated <= MAX_TAKEN ? stated : null;
  if (MEALS.test(text)) return null;
  const parts = DAY_PARTS.filter((p) => p.test(text)).length;
  return parts >= 2 ? (/\bor\b/i.test(text) ? null : parts) : 1;
}

interface Multiplier {
  /** How many of the marked dose a day comes to, or null when the text can be read in two ways. */
  factor: number | null;
  /** The same for a stated total: "1500 mg a day, 3 x 500 mg". Only less-than-daily still applies. */
  share: number | null;
  /** Every multiplier the text mentions, to recognize a total written next to its parts. */
  mentioned: Set<number>;
}

function multiplierOf(marked: string): Multiplier {
  let text = marked;
  let perTake = 1;
  let trailing = false;
  const mentioned = new Set<number>();
  const take = (n: number) => {
    mentioned.add(n);
    if (n <= MAX_TAKEN) perTake *= n;
  };

  // "3 x 500 mg", "2 capsules of 250 mg"
  text = text.replace(re(String.raw`\b(${N})\s*(?:[x×*]|${COUNT_NOUN_SOURCE}\s*(?:of|at|@|x))\s*(?=${MARK})`, 'gi'), (_, n: string) => {
    take(toNumber(n));
    return ' ';
  });
  // "two 500 mg". In digits, "2 500 mg" has two readings and never gets here.
  text = text.replace(re(String.raw`\b(two|three|four|five|six|seven|eight)\s+(?=${MARK})`, 'gi'), (_, n: string) => {
    take(toNumber(n));
    return ' ';
  });
  // "500 mg x3", "500 mg x 60 caps"
  text = text.replace(re(String.raw`${MARK}\s*[x×*]\s*(\d+)\b(?:\s*${COUNT_NOUN_SOURCE}\b)?`, 'gi'), (_, n: string) => {
    take(Number(n));
    trailing = Number(n) > 1 && Number(n) <= MAX_TAKEN;
    return `${MARK} `;
  });

  let unclear = NO_FIXED_AMOUNT.test(text);
  const isEach = re(String.raw`\beach\b(?!\s+(?:day|week|month|morning|night|evening|meal|time))|(?:\bper\s+|\/\s*)${COUNT_NOUN_SOURCE}\b`).test(text);
  for (const m of text.matchAll(re(COUNT_SOURCE, 'gi'))) {
    const n = toNumber(m[1]);
    mentioned.add(n);
    if (n <= 1 || n > MAX_TAKEN) continue;
    // "500 mg, 2 capsules" is 500 mg in two capsules on one label and 500 mg in each on the next.
    if (isEach) perTake *= n;
    else unclear = true;
  }
  text = text.replace(re(COUNT_SOURCE, 'gi'), ' ');

  const said = statedTimes(text);
  const times = timesADay(text, said);
  const share = perDayShare(text);
  said.forEach((n) => mentioned.add(n));
  // "500 mg daily, 3 times": a total, or a single dose?
  if (DAILY_AFTER_DOSE.test(marked) && (trailing || (times ?? 1) > 1)) unclear = true;

  return { factor: unclear || times == null || share == null ? null : perTake * times * share, share, mentioned };
}

/** The same dose written twice, as labels do: "125 mcg (5000 IU)". 40 IU to 1 mcg is vitamin D's. */
function sameDose(a: { amount: number; unit: KnownUnit }, b: { amount: number; unit: KnownUnit }): boolean {
  const mg = (d: typeof a) => (d.unit === 'g' ? d.amount * 1000 : d.unit === 'mcg' ? d.amount / 1000 : d.amount);
  if (a.unit !== 'iu' && b.unit !== 'iu') return Math.abs(mg(a) - mg(b)) < 1e-9;
  if (a.unit === b.unit) return a.amount === b.amount;
  const [iu, mass] = a.unit === 'iu' ? [a, b] : [b, a];
  return mass.unit === 'mcg' && iu.amount === mass.amount * 40;
}

const plausible = (amount: number) => amount > 0 && amount <= MAX_DOSE_AMOUNT;

/** A daily average is rounded to something a person can recognize; a dose as typed is never rounded. */
function daily(amount: number, factor: number): number {
  const exact = Number((amount * factor).toPrecision(12));
  if (Number.isInteger(factor)) return exact;
  return exact >= 10 ? Math.round(exact) : Number(exact.toPrecision(2));
}

export function readDailyDose(raw: string): DailyDose {
  const { text: numbers, twoReadings } = readable(raw);
  let text = withoutPrices(numbers).replace(DURATION, ' ');
  // Nobody takes 0 mg, or 10 million. Either means the number was misread, so it counts as missing.
  const found = [...text.matchAll(re(DOSE_SOURCE, 'gi'))].map((m) => ({ amount: Number(m[1]), unit: readUnit(m[2]) })).filter((d) => plausible(d.amount));

  if (found.length > 0) {
    if (twoReadings) return UNCLEAR;
    // "1500 mg a day (3 x 500)": the parts of a total, written without their unit.
    text = text.replace(/\b(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\b(?!\s*[a-zµ])/gi, (m, a: string, b: string) =>
      found.some((d) => d.amount === Number(a) * Number(b)) ? ' ' : m,
    );
    const distinct = found.filter((d, i) => found.findIndex((e) => sameDose(d, e)) === i);
    const m = multiplierOf(text.replace(re(DOSE_SOURCE, 'gi'), ` ${MARK} `));
    if (distinct.length === 1) {
      const factor = TOTAL.test(text) ? m.share : m.factor;
      return asDose(distinct[0], factor);
    }
    // "1500 mg (3 x 500 mg)": a total beside its parts, when the text itself says the number of parts.
    if (distinct.length === 2 && distinct[0].unit === distinct[1].unit) {
      const [large, small] = [...distinct].sort((a, b) => b.amount - a.amount);
      if (TOTAL.test(text) || m.mentioned.has(large.amount / small.amount)) return asDose(large, m.share);
    }
    return UNCLEAR;
  }

  // No unit anywhere. Everything that is a number but not a dose goes first: a price, a count, "2x/day".
  // Reading "1 scoop" as a quantity would turn "I don't know my dose" into a confident, absurd 1 mg.
  const outside = text.replace(/\([^)]*\)/g, ' ');
  const bare = withoutOtherNumbers(withoutTiming(outside.replace(re(COUNT_SOURCE, 'gi'), ' ')));
  const pattern = /(?<![\w.-])\d+(?:\.\d+)?(?![\w-])/g;
  const amounts = [...new Set([...bare.matchAll(pattern)].map((m) => Number(m[0])))].filter(plausible);
  if (amounts.length === 0) return /\d\/\d/.test(bare) ? UNCLEAR : NOTHING;
  if (twoReadings || amounts.length > 1) return UNCLEAR;
  const { factor } = multiplierOf(outside.replace(re(String.raw`(?<![\w.-])${amounts[0]}(?![\w.-])`), MARK));
  return factor == null ? UNCLEAR : { ...NOTHING, unitlessAmount: daily(amounts[0], factor) };
}

function asDose(d: { amount: number; unit: KnownUnit }, factor: number | null): DailyDose {
  if (factor == null) return UNCLEAR;
  const amount = daily(d.amount, factor);
  return plausible(amount) ? { ...NOTHING, dose: { amount, unit: d.unit } } : NOTHING;
}
