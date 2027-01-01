import { MAX_DOSE_AMOUNT } from '@/lib/constants';
import type { ExtractedItem } from '@/lib/types';

/**
 * A dose only exists when BOTH parts are present. No unit means no dose — never a default.
 * "1,000" is one thousand: Number() rejects it, which silently dropped the dose.
 */
export function composeDose(amount: string, unit: string): ExtractedItem['dose'] {
  const value = Number(amount.trim().replace(/,(?=\d{3}(?!\d))/g, ''));
  if (!(value > 0 && value <= MAX_DOSE_AMOUNT) || !unit) return null;
  return { amount: value, unit };
}
