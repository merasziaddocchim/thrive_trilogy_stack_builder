import type { ExtractedItem } from '@/lib/types';

/** A guess at the compound that the user has neither accepted nor corrected. */
export const isOpenMatch = (i: ExtractedItem): boolean => i.confidence === 'low' && !i.needsMatch && i.compoundId != null && !i.matchConfirmed;
