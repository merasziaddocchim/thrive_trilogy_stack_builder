// TECH_DOCS §2 Step 3 — Estimated Annual Waste. Kept SEPARATE from the 0–100 score,
// never folded in. Always a low–high RANGE, never a false-precision single number.
import { UNDERDOSE_WASTE_BAND, MONTHS_PER_YEAR } from './constants.js';
import type { ScoredCompoundInput, CompoundSubScore, DollarWaste } from './types.js';

/** A stack item paired with its computed sub-score, so waste can read both cost and dosing. */
export interface ScoredItem {
  item: ScoredCompoundInput;
  sub: CompoundSubScore;
}

/** Redundancy Waste: the whole price of every extra product (see ScoredCompoundInput.isExtra). Monthly dollars. */
export function redundancyWasteMonthly(scored: ScoredItem[]): number {
  return scored.reduce((sum, s) => (s.item.isExtra ? sum + Math.max(0, s.item.dollarsSpent) : sum), 0);
}

/**
 * Underdosing Waste: for products scoring below full dosing accuracy, an estimated portion
 * of their spend is not producing the intended structure/function benefit. Expressed as a
 * band (TECH_DOCS §2 Step 3 requires a range). Redundant products are excluded here so their
 * spend is not double-counted against the redundancy figure.
 */
export function underdosingWasteMonthly(
  scored: ScoredItem[],
): { low: number; high: number } {
  let point = 0;
  for (const s of scored) {
    if (s.item.isExtra) continue; // already counted in full above
    // A dose that a reviewed study gave people is not waste, even outside the range we compare with.
    if (s.sub.usedInStudies) continue;
    const da = s.sub.dosingAccuracy;
    if (da >= 100) continue;
    const shortfall = (100 - da) / 100;
    point += Math.max(0, s.item.dollarsSpent) * shortfall;
  }
  return {
    low: point * UNDERDOSE_WASTE_BAND.lowFactor,
    high: point * UNDERDOSE_WASTE_BAND.highFactor,
  };
}

export function computeDollarWaste(scored: ScoredItem[]): DollarWaste {
  const redundancyMonthly = redundancyWasteMonthly(scored);
  const under = underdosingWasteMonthly(scored);

  const monthlyLow = redundancyMonthly + under.low;
  const monthlyHigh = redundancyMonthly + under.high;
  return {
    redundancyMonthly: round2(redundancyMonthly),
    underdosingMonthlyLow: round2(under.low),
    underdosingMonthlyHigh: round2(under.high),
    annualLow: Math.round(monthlyLow * MONTHS_PER_YEAR),
    annualHigh: Math.round(monthlyHigh * MONTHS_PER_YEAR),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
