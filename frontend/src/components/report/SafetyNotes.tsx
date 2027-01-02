// Published warnings, and doses above every study we hold (CLAIMS_COMPLIANCE §4i). First on the Preview and
// the report, before the score, because it matters more than the score. Not a finding: it grades nothing.
// The wording comes from the backend.
import { IconAlert } from '@/components/ui/Icon';
import type { SafetyNotesData } from '@/lib/types';

export function SafetyNotes({ notes }: { notes?: SafetyNotesData | null }) {
  if (!notes || notes.items.length === 0) return null;
  return (
    <section className="mt-4 rounded-lg border border-adjust bg-adjust-soft p-4">
      <h2 className="flex items-center gap-2 font-700 text-headline">
        <span className="shrink-0 text-adjust">
          <IconAlert className="h-5 w-5" />
        </span>
        {notes.heading}
      </h2>
      <p className="mt-1 text-sm text-body">{notes.intro}</p>
      <ul className="mt-3 space-y-3">
        {notes.items.map((n, i) => (
          <li key={`${n.compound_id}-${i}`} className="text-sm text-headline">
            <p className="font-700">{n.compound}</p>
            <p className="mt-0.5">{n.text}</p>
            {n.source?.url && (
              <a href={n.source.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-block text-accent-hover underline underline-offset-4">
                {n.source.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
