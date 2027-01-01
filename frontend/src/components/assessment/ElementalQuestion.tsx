'use client';
// "Is 400 mg the magnesium itself?" (CLAIMS_COMPLIANCE §4g), on the Confirm screen.
//
// Studies count the mineral. Labels often show the weight of the whole compound as well, and the two
// differ several times over. We never convert one into the other: the label states the mineral's own
// weight in the Supplement Facts box, so anyone who is not sure is sent there for the number.
//
// The number is saved as it is typed and nothing closes when the box is left. Closing it moved the
// page between pressing and releasing Continue, and the press was lost.
import { useState } from 'react';
import { composeDose } from './dose';
import type { DoseBasis, ExtractedItem } from '@/lib/types';
import {
  ELEMENTAL_AMOUNT_LABEL,
  ELEMENTAL_ANSWERS,
  ELEMENTAL_HELP,
  ELEMENTAL_SKIP,
  elementalQuestion,
  elementalUsed,
} from '@/lib/constants';

/** An answer other than yes: the dose as it was entered, and the label amount typed so far. */
interface FromLabel {
  answer: DoseBasis;
  entered: NonNullable<ExtractedItem['dose']>;
  amount: string;
}

export function ElementalQuestion({ item, onChange }: { item: ExtractedItem; onChange: (next: ExtractedItem) => void }) {
  const [label, setLabel] = useState<FromLabel | null>(() =>
    item.dose && (item.doseBasis === 'compound' || item.doseBasis === 'unsure')
      ? { answer: item.doseBasis, entered: item.dose, amount: '' }
      : null,
  );
  if (!item.asksElemental || !item.dose) return null;

  const entered = label?.entered ?? item.dose;
  const fromLabel = label && composeDose(label.amount, 'mg');

  const save = (next: FromLabel | null) => {
    setLabel(next);
    const amount = next && composeDose(next.amount, 'mg');
    onChange({
      ...item,
      dose: amount ?? entered,
      doseState: amount ? 'explicit' : item.doseState,
      doseBasis: !next || amount ? 'elemental' : next.answer,
      userEdited: true,
    });
  };

  return (
    <fieldset className="mt-3 rounded-md bg-surface-subtle p-3">
      <legend className="float-left w-full text-sm font-700 text-headline">
        {elementalQuestion(`${entered.amount} ${entered.unit}`)}
      </legend>
      <p className="clear-both pt-1 text-xs text-body">{ELEMENTAL_HELP}</p>
      <div className="mt-2">
        {(Object.entries(ELEMENTAL_ANSWERS) as Array<[DoseBasis, string]>).map(([value, text]) => (
          <label key={value} className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-headline">
            <input
              type="radio"
              name={`basis-${item.clientId}`}
              checked={(label ? label.answer : item.doseBasis) === value}
              onChange={() => save(value === 'elemental' ? null : { answer: value, entered, amount: label?.amount ?? '' })}
              className="h-5 w-5 shrink-0 accent-accent"
            />
            {text}
          </label>
        ))}
      </div>
      {label && (
        <div className="mt-2">
          <label htmlFor={`basis-amount-${item.clientId}`} className="text-xs font-600 text-body">
            {ELEMENTAL_AMOUNT_LABEL}
          </label>
          <input
            id={`basis-amount-${item.clientId}`}
            inputMode="decimal"
            value={label.amount}
            onChange={(e) => save({ ...label, amount: e.target.value })}
            className="mt-1 block min-h-[44px] w-32 rounded-md border border-border bg-surface px-3 py-2 text-base text-headline focus:border-accent"
          />
          <p className="mt-2 text-xs text-body">{fromLabel ? elementalUsed(fromLabel.amount) : ELEMENTAL_SKIP}</p>
        </div>
      )}
    </fieldset>
  );
}
