// Two products of the same compound are one dose, taken from two bottles.
//
// Until 2027-01-02 each product was compared with the studied range on its own and every copy but one
// went to Stop with its whole price as waste. Two 250 mg NMN capsules, 500 mg a day and inside the
// range, were reported as $540 a year wasted. Following that advice halved the dose.
//
// Now the doses are added up first. A product is EXTRA only when the total is above both our range and
// every dose a reviewed study used, and the rest still reach the range without it (CLAIMS §4d).

export interface Product {
  doseMg: number;
  /** What it costs a month. Only used to choose between products that could equally go. */
  dollars: number;
}

export function splitExtras<T extends Product>(
  products: readonly T[],
  range: { lowMg: number | null; highMg: number | null; studiedHighMg: number | null },
): { kept: T[]; extra: T[] } {
  const kept = [...products];
  const extra: T[] = [];
  if (range.lowMg == null || range.highMg == null) return { kept, extra };
  const top = Math.max(range.highMg, range.studiedHighMg ?? 0);

  for (;;) {
    const total = sumMg(kept);
    if (kept.length < 2 || total <= top) return { kept, extra };
    const without = (p: T) => total - p.doseMg;
    const [drop] = kept
      .filter((p) => without(p) >= range.lowMg!)
      .sort(
        (a, b) =>
          Number(without(a) > top) - Number(without(b) > top) || // one that brings the total back first
          b.dollars - a.dollars ||
          b.doseMg - a.doseMg,
      );
    if (!drop) return { kept, extra };
    kept.splice(kept.indexOf(drop), 1);
    extra.push(drop);
  }
}

export const sumMg = (products: readonly Product[]): number => Number(products.reduce((sum, p) => sum + p.doseMg, 0).toPrecision(12));
