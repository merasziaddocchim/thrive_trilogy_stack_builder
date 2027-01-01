// Two different compounds that feed the same pathway (CLAIMS_COMPLIANCE §9), on the Preview and
// the report.
//
// Neutral on purpose: no Stop colour and no alert. It tells people about an overlap and what it
// costs; it does not tell them to drop anything, because no reviewed study supports that. The
// wording is founder-approved claim copy and comes from the backend.
import { IconLayers } from '@/components/ui/Icon';
import type { PathwayOverlap as Overlap } from '@/lib/types';

export function PathwayOverlaps({ overlaps }: { overlaps: Overlap[] | undefined }) {
  return (
    <>
      {(overlaps ?? []).map((o) => (
        <div
          key={o.heading}
          className="mt-3 flex items-start gap-3 rounded-lg border border-border bg-surface p-4"
        >
          <span className="mt-0.5 shrink-0 text-accent">
            <IconLayers className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-700 text-headline">{o.heading}</h3>
            <p className="mt-1 text-sm text-body">{o.body}</p>
          </div>
        </div>
      ))}
    </>
  );
}
