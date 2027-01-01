// The largest input we accept. Real stacks are far below all of these; they exist so that a
// mistake or an attack is turned away at the door instead of reaching the parser or the score.
//
// MAX_INTAKE_CHARS matters most. The parser's time grows with the SQUARE of some inputs: 50,000
// digits held the server for 8 seconds, and everyone else waits while it runs. At 5,000
// characters (over 100 supplements) the worst case measured is under a tenth of a second.
// The frontend shows the same number: MAX_STACK_CHARS in lib/constants.ts.
export const MAX_INTAKE_CHARS = 5_000;
export const MAX_STACK_ITEMS = 150;

/** In the unit typed. High enough for any IU dose; past it, the number was misread. */
export const MAX_DOSE_AMOUNT = 10_000_000;
/** Dollars a month, for one item or for the whole stack. */
export const MAX_MONTHLY_DOLLARS = 100_000;
