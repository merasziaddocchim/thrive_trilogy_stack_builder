'use client';
// Screen 4 — "Confirm What We Found" (prompt §4a). Because extraction is LLM-based and
// sometimes wrong, the user reviews an editable list BEFORE anything downstream treats it
// as ground truth. Low-confidence/unmatched items are visibly flagged, not hidden. The
// user can confirm as-is, correct a match, remove an item, or add one manually. Reviewing
// is enough to continue — editing is optional. This step is what makes the §5 Preview
// honesty rule trustworthy.
//
// A CORRECTED NAME IS MATCHED AGAIN. Until 2026-12-31 editing the name changed only the text on
// screen: the item kept the compound id of the wrong guess, so the report scored exactly what the
// user had just said they do not take. Items added by hand never got an id at all.
import { useEffect, useId, useState } from 'react';
import { matchName } from '@/lib/data';
import { SampleDataBanner } from '@/components/ui/SampleDataBanner';
import { StepShell } from './StepShell';
import { composeDose } from './dose';
import { isOpenMatch } from './open-match';
import { ElementalQuestion } from './ElementalQuestion';
import { Button } from '@/components/ui/primitives';
import { IconPencil, IconTrash, IconPlus, IconAlert, IconCheck } from '@/components/ui/Icon';
import { DELIVERY_LABELS, type AuditState } from './audit-state';
import type { ExtractedItem, DeliveryFormat } from '@/lib/types';
import {
  INTAKE_METHOD_NOTE,
  CONFIRM_NO_DOSE_BADGE,
  CONFIRM_NO_DOSE_BODY,
  CONFIRM_UNCERTAIN_BADGE,
  CONFIRM_DOSE_UNCLEAR,
  MATCH_NO,
  MATCH_OPEN,
  MATCH_YES,
  matchQuestion,
  DOSE_FIELD_LABEL,
  perDay,
  CONFIRM_LOOKUP_FAILED,
  ELEMENTAL_OPEN,
  unitInferredNote,
} from '@/lib/constants';

let nextId = 1000;

// The units a dose may be entered in — the same set the backend parser understands. Listed
// explicitly so the Unit control is a choice from a known set rather than free text that could
// silently become an unrecognized unit (which the API now refuses to convert rather than
// treating as mg).
const DOSE_UNITS: Array<{ value: string; label: string }> = [
  { value: 'mg', label: 'mg' },
  { value: 'mcg', label: 'mcg' },
  { value: 'g', label: 'g' },
  { value: 'iu', label: 'IU' },
];

/** The fields a dose edit changes. A dose the user typed or confirmed is no longer inferred. */
function doseEdit(amount: string, unit: string): Partial<ExtractedItem> {
  const dose = composeDose(amount, unit);
  return { dose, doseState: dose ? 'explicit' : 'missing', doseBasis: null, userEdited: true };
}

/**
 * Look up an item's edited name, or null when the lookup failed.
 *
 * An INFERRED unit came from the old compound's default, so it cannot survive the correction
 * (CLAIMS_COMPLIANCE §4b: only the matched compound's own default may supply one). The bare
 * amount is sent along with the new name and the unit is inferred again, or not at all.
 */
function lookUpName(item: ExtractedItem): Promise<ExtractedItem | null> {
  const name = item.canonicalName?.trim() ?? '';
  return matchName(item.doseState === 'assumed' && item.dose ? `${name} ${item.dose.amount}` : name);
}

/** Apply a lookup to the item as it is NOW, keeping a dose the user typed while it ran. */
function applyMatch(item: ExtractedItem, found: ExtractedItem): ExtractedItem {
  return {
    ...item,
    rawText: found.rawText,
    canonicalName: found.canonicalName ?? item.canonicalName,
    compoundId: found.compoundId,
    confidence: found.confidence,
    needsMatch: false,
    matchConfirmed: false,
    asksElemental: found.asksElemental,
    doseBasis: null,
    // A dose we asked about is still open after the name is corrected: only the name was looked up.
    ...(item.doseState === 'explicit' || (item.doseState === 'unclear' && !found.dose) ? {} : { dose: found.dose, doseState: found.doseState }),
  };
}

function blankItem(): ExtractedItem {
  return {
    clientId: `manual-${nextId++}`,
    rawText: '',
    canonicalName: '',
    compoundId: null,
    dose: null,
    deliveryFormat: null,
    monthlyPrice: null,
    confidence: 'high',
    doseState: 'missing',
    userEdited: true,
  };
}

/**
 * Badge for ONE item, expressing two independent facts (CLAIMS_COMPLIANCE §4b):
 * whether the compound was recognized, and whether it still needs a dose.
 *
 * The warning treatment is now reserved for a genuinely uncertain MATCH. A recognized compound
 * awaiting a dose gets a neutral "Add a dose" chip: nothing about it is doubtful, so styling it
 * as a problem told the user we were unsure of something we were not unsure of.
 */
function ItemFlag({ item }: { item: ExtractedItem }) {
  // Edited, not looked up yet. Neither recognized nor "not recognized": nobody has checked.
  if (item.needsMatch) {
    return (
      <span className="inline-flex items-center gap-1 rounded-pill bg-surface-subtle px-2 py-0.5 text-xs font-600 text-body">
        Not matched yet
      </span>
    );
  }
  if (item.confidence === 'unmatched') {
    return (
      <span className="inline-flex items-center gap-1 rounded-pill bg-tier-c-soft px-2 py-0.5 text-xs font-600 text-tier-c">
        <IconAlert className="h-3.5 w-3.5" /> Not recognized — please check
      </span>
    );
  }
  if (isOpenMatch(item)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-pill bg-tier-c-soft px-2 py-0.5 text-xs font-600 text-tier-c">
        <IconAlert className="h-3.5 w-3.5" /> {CONFIRM_UNCERTAIN_BADGE}
      </span>
    );
  }
  // Recognized. The only remaining question is the dose — a neutral prompt, not a warning.
  if (item.doseState === 'missing' || item.doseState === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-pill bg-surface-subtle px-2 py-0.5 text-xs font-600 text-body">
        <IconPlus className="h-3.5 w-3.5" /> {CONFIRM_NO_DOSE_BADGE}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-keep-soft px-2 py-0.5 text-xs font-600 text-keep">
      <IconCheck className="h-3.5 w-3.5" /> Recognized
    </span>
  );
}

function ItemRow({
  item,
  onChange,
  onRematch,
  onRemove,
}: {
  item: ExtractedItem;
  onChange: (next: ExtractedItem) => void;
  /** Look the edited name up. Does nothing when the name has not changed. */
  onRematch: () => void;
  onRemove: () => void;
}) {
  const fieldId = useId();
  const [editing, setEditing] = useState(!item.canonicalName);
  // Held locally so a half-entered dose ("250", no unit yet) survives a re-render without
  // being written to state as a dose. Only composeDose() promotes the pair to a real dose.
  const [amountDraft, setAmountDraft] = useState(item.dose ? String(item.dose.amount) : '');
  const [unitDraft, setUnitDraft] = useState(item.dose?.unit ?? '');
  // The yellow border marks an uncertain MATCH only. A recognized compound waiting on a dose is
  // not a problem to flag — it is a field to fill.
  const flagged = isOpenMatch(item) || (item.confidence === 'unmatched' && !item.needsMatch);
  // The draft, or the stored amount when it came from somewhere else (a dose typed in the name).
  const amountText = amountDraft || (item.dose ? String(item.dose.amount) : '');

  return (
    <li
      className={`rounded-lg border bg-surface p-4 ${
        flagged ? 'border-tier-c' : 'border-border'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <ItemFlag item={item} />
          {!editing ? (
            <>
              <p className="mt-2 font-700 text-headline">
                {item.canonicalName || <span className="text-muted">Unnamed item</span>}
              </p>
              <p className="mt-0.5 text-sm text-body">
                {item.dose ? perDay(`${item.dose.amount} ${item.dose.unit}`) : 'Dose not recognized'}
                {item.deliveryFormat ? ` · ${DELIVERY_LABELS[item.deliveryFormat]}` : ''}
              </p>
              {/* §4b: an inferred unit MUST be shown, stating the value as entered and the unit
                  applied, and must stay editable — an inference the user cannot see must not be
                  scored. The resolved dose renders normally above; this sits beneath it. */}
              {item.doseState === 'assumed' && item.dose && (
                <p className="mt-1 text-xs text-body">
                  {unitInferredNote(item.rawText, item.dose.unit)}
                </p>
              )}
              {item.doseState === 'missing' && item.confidence !== 'unmatched' && !isOpenMatch(item) && (
                <p className="mt-1 text-xs text-muted">{CONFIRM_NO_DOSE_BODY}</p>
              )}
              {item.doseState === 'unclear' && (
                <p className="mt-1 text-xs font-600 text-headline">{CONFIRM_DOSE_UNCLEAR}</p>
              )}
              {item.rawText && item.doseState !== 'assumed' && !isOpenMatch(item) && (
                <p className="mt-1 text-xs text-muted">You typed: “{item.rawText}”</p>
              )}
            </>
          ) : (
            <div className="mt-3 space-y-3">
              {/* An unrecognized item opens here with an empty name, so without this line the
                  user is asked to fix an entry the screen does not show them. */}
              {item.rawText && <p className="text-xs text-muted">You typed: “{item.rawText}”</p>}
              <div>
                <label htmlFor={`${fieldId}-name`} className="text-xs font-600 text-muted">Compound name</label>
                <input
                  id={`${fieldId}-name`}
                  value={item.canonicalName ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...item,
                      canonicalName: e.target.value,
                      compoundId: null,
                      confidence: 'unmatched',
                      needsMatch: true,
                      matchConfirmed: false,
                      asksElemental: false,
                      doseBasis: null,
                      userEdited: true,
                    })
                  }
                  onBlur={onRematch}
                  maxLength={200}
                  placeholder="e.g. Resveratrol"
                  className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-headline focus:border-accent"
                />
              </div>
              {/* A dose exists only when BOTH an amount and a unit are present.
                  The Dose box used to write `unit: item.dose?.unit ?? 'mg'` — a global mg
                  fallback applied invisibly, with no unit rendered anywhere, which is exactly
                  what CLAIMS_COMPLIANCE §4b forbids: an inferred unit the user cannot see must
                  not be scored, and a unit may only come from the compound's own stored default
                  or from an explicit choice. There is no compound default to reach for here, so
                  the choice is the user's, made visibly, or there is no dose. */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor={`${fieldId}-dose`} className="text-xs font-600 text-muted">{DOSE_FIELD_LABEL}</label>
                  <input
                    id={`${fieldId}-dose`}
                    inputMode="decimal"
                    value={amountText}
                    onChange={(e) => {
                      setAmountDraft(e.target.value);
                      onChange({ ...item, ...doseEdit(e.target.value, item.dose?.unit ?? unitDraft) });
                    }}
                    placeholder="250"
                    className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-headline focus:border-accent"
                  />
                </div>
                <div className="w-28">
                  <label htmlFor={`${fieldId}-unit`} className="text-xs font-600 text-muted">Unit</label>
                  <select
                    id={`${fieldId}-unit`}
                    value={item.dose?.unit ?? unitDraft}
                    onChange={(e) => {
                      setUnitDraft(e.target.value);
                      onChange({ ...item, ...doseEdit(amountText, e.target.value) });
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-headline focus:border-accent"
                  >
                    <option value="">Not sure</option>
                    {DOSE_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor={`${fieldId}-format`} className="text-xs font-600 text-muted">Format</label>
                <select
                  id={`${fieldId}-format`}
                  value={item.deliveryFormat ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...item,
                      deliveryFormat: (e.target.value || null) as DeliveryFormat | null,
                      userEdited: true,
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-headline focus:border-accent"
                >
                  <option value="">Not sure</option>
                  {Object.entries(DELIVERY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            aria-label={editing ? 'Done editing' : 'Correct this match'}
            onClick={() => setEditing((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface-subtle hover:text-accent"
          >
            {editing ? <IconCheck className="h-5 w-5" /> : <IconPencil className="h-5 w-5" />}
          </button>
          <button
            aria-label="Remove this item"
            onClick={onRemove}
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-stop-soft hover:text-stop"
          >
            <IconTrash className="h-5 w-5" />
          </button>
        </div>
      </div>
      {!editing && isOpenMatch(item) && (
        <fieldset className="mt-3 rounded-md bg-surface-subtle p-3">
          <legend className="float-left w-full text-sm font-700 text-headline">
            {matchQuestion(item.rawText, item.canonicalName ?? '')}
          </legend>
          <div className="clear-both flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => onChange({ ...item, matchConfirmed: true })}
              className="min-h-[44px] rounded-pill border border-accent px-4 text-sm font-700 text-accent"
            >
              {MATCH_YES}
            </button>
            <button
              type="button"
              onClick={() => {
                // Kept as an item we do not know, and opened so the name can be corrected. Nothing is dropped.
                onChange({ ...item, canonicalName: null, compoundId: null, confidence: 'unmatched', asksElemental: false, doseBasis: null, userEdited: true });
                setEditing(true);
              }}
              className="min-h-[44px] rounded-pill border border-border px-4 text-sm font-700 text-headline"
            >
              {MATCH_NO}
            </button>
          </div>
        </fieldset>
      )}
      {!editing && !isOpenMatch(item) && <ElementalQuestion item={item} onChange={onChange} />}
    </li>
  );
}

export function ConfirmStep({
  state,
  patch,
  onBack,
  onContinue,
}: {
  state: AuditState;
  patch: (p: Partial<AuditState>) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const [items, setItems] = useState<ExtractedItem[]>(state.extracted);
  const [checking, setChecking] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [reminded, setReminded] = useState(false);

  // Saved from an effect, not alongside each setItems: a lookup finishes after other edits may
  // have been made, so every update is applied to the latest list rather than a captured one.
  useEffect(() => patch({ extracted: items }), [items, patch]);

  const replace = (next: ExtractedItem) =>
    setItems((list) => list.map((i) => (i.clientId === next.clientId ? next : i)));

  const isPending = (i: ExtractedItem) => Boolean(i.needsMatch && i.canonicalName?.trim());

  /** Asked what the dose counts, and not answered. "Not sure" is an answer. */
  const isOpenQuestion = (i: ExtractedItem) => Boolean(i.asksElemental && i.dose && !i.doseBasis && !isOpenMatch(i));

  /** Look one item up and show the result, unless its name changed again in the meantime. */
  const lookUp = async (item: ExtractedItem): Promise<ExtractedItem | null> => {
    const found = await lookUpName(item);
    if (!found) return null;
    setItems((list) =>
      list.map((i) =>
        i.clientId === item.clientId && i.needsMatch && i.canonicalName === item.canonicalName
          ? applyMatch(i, found)
          : i,
      ),
    );
    return applyMatch(item, found);
  };

  /** Look up every name still waiting. Returns the full list as it stands afterwards. */
  const lookUpPending = async (): Promise<{ list: ExtractedItem[]; allSure: boolean }> => {
    const pending = items.filter(isPending);
    setChecking(true);
    const results = await Promise.all(pending.map(lookUp));
    setChecking(false);
    setLookupFailed(results.includes(null));
    return {
      list: items.map((i) => results[pending.indexOf(i)] ?? i),
      allSure: results.every((r) => r?.confidence === 'high'),
    };
  };

  // Names still waiting are looked up before moving on. If any is not a sure match, stay here
  // once so the user sees the result. A guess still needs a yes (open-match.ts).
  const handleContinue = async () => {
    let list = items;
    if (items.some(isPending) && !lookupFailed) {
      const result = await lookUpPending();
      if (!result.allSure) return;
      list = result.list;
    }
    // Same once-only stop for an open question. Continuing again leaves those items out.
    if (!reminded && list.some((i) => isOpenQuestion(i) || isOpenMatch(i))) {
      setReminded(true);
      return;
    }
    // Saved explicitly: leaving unmounts this screen, and the effect above may not run again.
    patch({ extracted: list, reviewedExtraction: true });
    onContinue();
  };

  // Counts genuinely uncertain MATCHES only. It used to count `confidence !== 'high'`, which
  // — because a doseless item was demoted to 'low' — announced "2 items need a quick look"
  // over two compounds we had matched exactly. Items awaiting a dose are prompted on the row
  // itself and are not counted here; at zero the banner does not render at all.
  const uncertainCount = items.filter((i) => isOpenMatch(i) || (i.confidence === 'unmatched' && !i.needsMatch)).length;

  return (
    <StepShell
      step="Confirm"
      title="Here's what we found — anything to fix?"
      subtext="We read your entry and matched it to compounds in our database. Check the flagged items, then continue. You don't have to change anything."
      onBack={onBack}
      onContinue={() => void handleContinue()}
      continueDisabled={checking}
      continueLabel={checking ? 'Checking…' : 'Looks right — continue'}
      footnote={
        <p className="text-xs text-muted">{INTAKE_METHOD_NOTE}</p>
      }
    >
      {state.extractedIsSample && (
        <SampleDataBanner className="mb-4">
          This is a sample list, not what you typed. This build isn&apos;t connected to the service
          that reads your entry.
        </SampleDataBanner>
      )}
      {uncertainCount > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-md bg-tier-c-soft px-3 py-2 text-sm text-tier-c">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {uncertainCount} item{uncertainCount > 1 ? 's need' : ' needs'} a quick look — we
            weren&apos;t confident about {uncertainCount > 1 ? 'them' : 'it'}.
          </span>
        </div>
      )}

      <ul className="space-y-3">
        {items.map((item) => (
          <ItemRow
            key={item.clientId}
            item={item}
            onChange={(next) => {
              setLookupFailed(false);
              replace(next);
            }}
            onRematch={() => {
              if (isPending(item)) void lookUp(item);
            }}
            onRemove={() => setItems((list) => list.filter((i) => i.clientId !== item.clientId))}
          />
        ))}
      </ul>

      <button
        onClick={() => setItems((list) => [...list, blankItem()])}
        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2 text-sm font-600 text-accent hover:border-accent"
      >
        <IconPlus className="h-4 w-4" /> Add something we missed
      </button>

      {reminded && items.some(isOpenMatch) && (
        <p role="alert" className="mt-4 text-sm font-600 text-headline">
          {MATCH_OPEN}
        </p>
      )}
      {reminded && items.some(isOpenQuestion) && (
        <p role="alert" className="mt-4 text-sm font-600 text-headline">
          {ELEMENTAL_OPEN}
        </p>
      )}

      {lookupFailed && (
        <div role="alert" className="mt-4 text-sm font-600 text-stop">
          <p>{CONFIRM_LOOKUP_FAILED}</p>
          <button
            onClick={() => void lookUpPending()}
            disabled={checking}
            className="min-h-[44px] underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}
    </StepShell>
  );
}
