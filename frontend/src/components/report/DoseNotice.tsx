// A mineral left out of the score because we do not know what its dose counts (CLAIMS_COMPLIANCE
// §4g), on the Preview and the report. Neutral: the user did nothing wrong, and nothing was found.
// The wording comes from the backend.
import { IconAlert } from '@/components/ui/Icon';

export function DoseNotice({ notice }: { notice?: { heading: string; body: string } | null }) {
  if (!notice) return null;
  return (
    <div className="mt-3 flex items-start gap-3 rounded-lg border border-border bg-surface p-4">
      <span className="mt-0.5 shrink-0 text-accent">
        <IconAlert className="h-5 w-5" />
      </span>
      <div>
        <h3 className="font-700 text-headline">{notice.heading}</h3>
        <p className="mt-1 text-sm text-body">{notice.body}</p>
      </div>
    </div>
  );
}

/** Above a published upper limit. Sits with the finding, in the open, with its source. */
export function LimitNote({ note, className = '' }: { note?: LimitNoteData | null; className?: string }) {
  if (!note) return null;
  return (
    <p className={`text-sm text-body ${className}`}>
      {note.text}{' '}
      {note.source.url && (
        <a href={note.source.url} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
          {note.source.label}
        </a>
      )}
    </p>
  );
}

export interface LimitNoteData {
  text: string;
  source: { label: string; url: string | null };
}
