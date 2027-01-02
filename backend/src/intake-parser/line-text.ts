// What the words and numbers on one line of a stack are: which are a dose, which are about when it is
// taken, and which are left over as the product's name. Text only; no compound is known here.
import { UNIT_PATTERN } from './units.js';

const COUNT_NOUN = String.raw`(?:scoops?|caps?|capsules?|tabs?|tablets?|softgels?|pills?|servings?|drops?|sprays?|pumps?|gummies|gummy|sachets?|sticks?|lozenges?)`;
/** Amounts we cannot turn into a weight, and numbers that are not an amount at all. */
const NOT_A_DOSE = String.raw`(?:teaspoons?|tablespoons?|tsps?|tbsps?|ml|cc|oz|ounces?|cups?|billion|million|cfus?|percent|days?|weeks?|months?|years?|hours?|hrs?|minutes?|mins?)`;
const WORD_NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] as const;
const N = String.raw`(?:\d+(?:\.\d+)?|${WORD_NUMBERS.join('|')})`;

export const DOSE_SOURCE = String.raw`(\d+(?:\.\d+)?)\s*(${UNIT_PATTERN})`;
export const COUNT_SOURCE = String.raw`\b(${N})\s*(?:\/\s*\d\s*)?${COUNT_NOUN}\b`;
export const NUMBER_SOURCE = N;
export const COUNT_NOUN_SOURCE = COUNT_NOUN;

export function toNumber(written: string): number {
  const word = (WORD_NUMBERS as readonly string[]).indexOf(written.toLowerCase());
  return word >= 0 ? word + 1 : Number(written);
}

// A comma used as a THOUSANDS SEPARATOR — "1,000 mg", "50,000 IU", "$1,200" — as opposed to one
// separating two list entries. Before 2026-12-31 "NMN 1,000 mg" was split at the comma and read as 0 mg.
//
// What has to hold, and why:
//   • exactly three digits after it, no fourth — "NMN 500,1000 mg" is a list, not a number.
//   • no letter or digit welded to the front — "B12,500 mcg" is B12 at 500 mcg.
//   • not the number in a name that is written with a space or hyphen — "omega 3,500mg",
//     "MK-7,100 mcg", "CoQ 10,100 mg" are a name and then a dose.
//   • a three-digit leading group only with ,000 after it — "100,000 IU" is one dose, while
//     "250,500" is far likelier to be two.
const AFTER_NAME = String.raw`(?<![\d.,A-Za-z])(?<!\b(?:omega|mk|coq)[\s-]*)`;
const GROUPED_NUMBER = new RegExp(String.raw`${AFTER_NAME}(?:\d{1,2}(?:,\d{3})+|\d{3}(?:,000)+)(?!\d)`, 'gi');
// A comma used as a DECIMAL POINT: "2,5 g", "0,5 g", as most of Europe and North Africa writes it. Only
// with a unit right behind it, or as the last thing in the entry: "NMN 500,10 g creatine" is a list.
const DECIMAL_COMMA = new RegExp(
  String.raw`${AFTER_NAME}(?<!\bvitamine?\s+[a-z]\s+)\d{1,2},\d{1,2}(?!\d)(?=\s*${UNIT_PATTERN})|${AFTER_NAME}\d,\d(?=\s*(?:$|[\n;]))`,
  'gi',
);

/** Positions of the commas that sit inside a number, so that they do not separate two products. */
export function commasInNumbers(text: string): Set<number> {
  const found = new Set<number>();
  for (const pattern of [GROUPED_NUMBER, DECIMAL_COMMA]) {
    for (const m of text.matchAll(pattern)) {
      for (let i = 0; i < m[0].length; i++) if (m[0][i] === ',') found.add(m.index + i);
    }
  }
  return found;
}

// A number that is part of the NAME but written apart from it: "Omega-3", "KSM-66", "vitamin b 12".
// Listed rather than inferred, because "vitamin d 3" is a name and "vitamin d 50" is a dose, and only
// knowing the names tells them apart. A unit right after it makes it a dose: "omega 3 g".
const NAME_NUMBER = new RegExp(
  String.raw`\b(?:omega[\s-]+[3679]|mk[\s-]+[47]|co?q[\s-]+10|ksm[\s-]+66|vitamin\s+b[\s-]+\d{1,2}|vitamin\s+d[\s-]+[23]|vitamin\s+k[\s-]+[12])\b(?!\s*${UNIT_PATTERN})`,
  'gi',
);

const FRACTION_SIGNS: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4' };
// "1 500 mg" is 1500 mg, or one 500 mg capsule. "1.500 mg" is 1500 mg, or 1.5 mg. "250-500 mg" is a range.
const SPACED_NUMBER = new RegExp(String.raw`(?<![\w.,-])\d{1,3} \d{3}(?=\s*${UNIT_PATTERN})`, 'i');
const DOTTED_THOUSAND = new RegExp(String.raw`(?<![\d.,A-Za-z])[1-9]\d{0,2}\.\d{3}(?!\d)(?=\s*(?!g)(?:${UNIT_PATTERN}|$))`, 'i');
const RANGE = new RegExp(
  String.raw`(?<![\w.-])\d+(?:\.\d+)?\s*(?:${UNIT_PATTERN})?\s*(?:-|–|—|\bto\b)\s*\d+(?:\.\d+)?(?![\d.]|\s*(?:${COUNT_NOUN}|x|times?)\b)`,
  'i',
);

// "2-3 times a day", "1 or 2 capsules"
const VARIES = new RegExp(String.raw`(?<![\w.])\d{1,2}\s*(?:-|–|—|\bto\b|\bor\b)\s*\d{1,2}\s*(?:${COUNT_NOUN}|x|times?)\b`, 'i');

export interface ReadableLine {
  text: string;
  /** The line holds a number that can honestly be read in two ways. */
  twoReadings: boolean;
}

/** Rewrite every number the way the patterns below expect it. The user is always shown the original. */
export function readable(raw: string): ReadableLine {
  const text = raw
    .replace(/[\u00A0\u2007\u2009\u202F]/g, ' ')
    .replace(/[\u00B5\u03BC]/g, 'µ')
    .replace(/[½¼¾]/g, (c) => ` ${FRACTION_SIGNS[c]}`)
    .replace(/\bomega[\s-]*3[\s-]+6(?:[\s-]+9)?\b/gi, 'omega3')
    .replace(NAME_NUMBER, (n) => n.replace(/[\s-]+(\d+)$/, '$1'))
    .replace(GROUPED_NUMBER, (n) => n.replace(/,/g, ''))
    .replace(DECIMAL_COMMA, (n) => n.replace(',', '.'))
    .replace(/(?<![\w.,-])(\d{1,3})((?: 000)+)(?!\d)/g, (_, first: string, rest: string) => first + rest.replace(/ /g, ''))
    .replace(/(?<![\w.])\.(\d)/g, '0.$1')
    .replace(new RegExp(String.raw`(?<![\d.,/])(?:(\d) )?([1-3])\/([2-4])(?=\s*(?:of\s+a\s+|a\s+)?${UNIT_PATTERN})`, 'gi'), (_, whole, a, b) =>
      String(Number(whole ?? 0) + Number(a) / Number(b)),
    );
  return { text, twoReadings: SPACED_NUMBER.test(text) || DOTTED_THOUSAND.test(text) || RANGE.test(text) || VARIES.test(text) };
}

export const PRICE = /(?:[$£€]\s?\d+(?:\.\d+)?|\b\d+(?:\.\d+)?\s?(?:[$£€](?!\s?\d)|(?:dollars?|euros?|usd|eur|gbp|bucks)\b))(?:\s*(?:\/|per|a|each|every)?\s*(?:mo(?:nth(?:ly)?)?|y(?:ea)?r(?:ly)?)\b)?/gi;
export const withoutPrices = (text: string): string => text.replace(PRICE, ' ');

/** Words about how often and when, which are never part of a name. */
const TIMING = new RegExp(
  [
    // Two digits at most: "3/day" is how often, "500/day" is how much.
    String.raw`(?<![\d.])(?:\d{1,2}|${WORD_NUMBERS.join('|')}|once|twice|thrice)\s*(?:x|×|times?)?\s*(?:\/|per\s+|an?\s+|each\s+|every\s+)\s*(?:day|week|wk|month)\b`,
    String.raw`\b${N}\s*(?:x(?:d|day|daily)\b|(?:x|×|times?)(?=[\s/,.;)]|$))`,
    String.raw`\bx\s*\d+\b`,
    String.raw`\bevery\s+(?:other|second|${N}(?:st|nd|rd|th)?)?\s*(?:days?|weeks?|hours?|hrs?)\b`,
    String.raw`\b(?:per|an?|each|every)\s+(?:day|week|wk|month|night|morning|evening)\b`,
    String.raw`\/\s*(?:day|d|week|wk|month|mo)\b`,
    String.raw`\b(?:once|twice|thrice|daily|weekly|monthly|biweekly|bid|tid|qid|qd|eod)\b`,
    String.raw`\b\d{1,2}(?::\d\d)?\s*[ap]\.?m\b`,
    String.raw`\b(?:at|in\s+the|before|after|with|on\s+an)\s+(?:my\s+|a\s+)?(?:night|bed|bedtime|mornings?|evenings?|noon|breakfast|lunch|dinner|supper|food|meals?|water|empty\s+stomach)\b|\bnightly\b`,
  ].join('|'),
  'gi',
);
export const withoutTiming = (text: string): string => text.replace(TIMING, ' ');

const DOSES = new RegExp(DOSE_SOURCE, 'gi');
const COUNTS = new RegExp(COUNT_SOURCE, 'gi');
const OTHER_NUMBERS = new RegExp(String.raw`\b\d+(?:\.\d+)?\s*(?:%|${NOT_A_DOSE}\b)|\b\d+\/\d+\b`, 'gi');
export const withoutOtherNumbers = (text: string): string => text.replace(OTHER_NUMBERS, ' ');

/** The line without prices, doses, counts and timing: roughly the name, and any comment. */
function nameText(text: string): string {
  return withoutTiming(withoutPrices(text).replace(DOSES, ' ').replace(COUNTS, ' ')).replace(OTHER_NUMBERS, ' ');
}

// Words that are never a product on their own: grammar, hedges, and talk about the dose or the time.
// A fragment merges into the product before it only when ALL its words are here. Anything else keeps its
// own row. Bias is deliberately toward surfacing, so words that do name products ("sleep", "one" as in
// "One A Day") stay out.
const COMMENTARY = new Set<string>([
  'a', 'an', 'the', 'of', 'on', 'in', 'at', 'to', 'for', 'with', 'and', 'or', 'per',
  'my', 'its', 'it', 'is', 'was', 'im', 'i', 'am', 'me', 'that', 'this', 'as', 'but',
  'not', 'no', 'sure', 'unsure', 'maybe', 'perhaps', 'probably', 'possibly', 'unknown',
  'idk', 'dunno', 'dont', 'do', 'know', 'knew', 'remember', 'forget', 'forgot', 'cant',
  'cannot', 'wont', 'didnt', 'doesnt', 'havent', 'recall', 'idea', 'think', 'thinking',
  'guess', 'roughly', 'about', 'around', 'approx', 'approximately', 'ish', 'some', 'sort',
  'kind', 'bit', 'little', 'few', 'couple', 'several', 'various', 'whatever', 'something',
  'anything', 'stuff', 'thing', 'things', 'not_sure', 'unsure',
  'dose', 'doses', 'dosage', 'amount', 'amounts', 'quantity', 'serving', 'servings', 'much',
  'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'total', 'split', 'divided', 'each', 'every', 'other', 'needed',
  'day', 'days', 'daily', 'week', 'weeks', 'weekly', 'month', 'months', 'monthly', 'time', 'times',
  'once', 'twice', 'thrice', 'morning', 'mornings', 'noon', 'midday', 'afternoon', 'evening', 'evenings',
  'night', 'nights', 'bed', 'bedtime', 'pm', 'before', 'after', 'when', 'then', 'breakfast', 'lunch',
  'dinner', 'supper', 'meal', 'meals', 'food', 'water', 'empty', 'stomach', 'take', 'taking', 'taken', 'takes', 'also',
  'powder', 'liposomal', 'sublingual', 'subcutaneous', 'injection', 'injections', 'injectable',
  'iu', 'ui', 'mg', 'mcg', 'ug', 'scoop', 'scoops', 'cap', 'caps', 'capsule', 'capsules', 'tab', 'tabs',
  'tablet', 'tablets', 'softgel', 'softgels', 'pill', 'pills', 'teaspoon', 'teaspoons', 'tsp', 'tablespoon', 'tbsp',
]);

// A name that is a letter-and-number code: "D3", "K2", "B12", "B-6", "Q10", "P5P". "x2" is a count.
// The word test below drops digits and single letters, so until 2027-01-01 nothing was left of these and
// the line was merged into the one above: "Berberine 1000 mg / D3 3000 IU" became one item, and the
// vitamin D vanished without a word to the user.
const CODE_NAME = /\b(?!x-?\d)(?:[a-z]+\d+[a-z]*|[a-z]{1,2}-\d{1,2})\b/i;
// A vitamin named by its letter alone, with a number right after it: "C 500 mg", "D 1000 IU".
const LETTER_VITAMIN = /^\s*[bcdek]\s+\d/i;
// Brands that are otherwise made only of words about timing. "one a day" in lower case is a comment.
const ONE_A_DAY = /\b(?:One[\s-]A|Two[\s-]Per)[\s-]Day\b/;

/** Whether the text names a product of its own, recognized or not. */
export function namesSomething(text: string): boolean {
  if (CODE_NAME.test(text) || LETTER_VITAMIN.test(text) || ONE_A_DAY.test(text)) return true;
  return nameText(text)
    .replace(/['’]/g, '') // "don't" -> "dont", so that it matches the list
    .toLowerCase()
    .split(/[^a-zà-ÿ]+/)
    .some((word) => word.length >= 2 && !COMMENTARY.has(word));
}

/** The part of a line to look up in the registry. Brand and format notes in brackets are left out. */
export function nameGuess(text: string): string {
  return nameText(text.replace(/\([^)]*\)/g, ' '))
    .replace(/(?<![\w-])\d+(?:\.\d+)?(?![\w-])/g, ' ')
    .replace(/[-–,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
