// Visible notice shown when the UI is rendering fixture/sample data (scores, findings,
// evidence tiers, or the list on Confirm) — i.e. when lib/data.ts fell back to fixtures because
// no backend is configured. `children` replaces the default explanation. It makes the placeholder state unmistakable so
// no figure can be mistaken for a genuine finding. Rendered conditionally on `isSample`.
import type { ReactNode } from 'react';
import { IconAlert } from '@/components/ui/Icon';

export function SampleDataBanner({
  className = '',
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-lg border border-tier-c bg-tier-c-soft p-3 text-sm ${className}`}
    >
      <span className="mt-0.5 shrink-0 text-tier-c">
        <IconAlert className="h-5 w-5" />
      </span>
      <p className="text-tier-c">
        <span className="font-700">Preview build — sample data, not a real result.</span>{' '}
        {children ?? (
          <>
            The scores, findings, and evidence tiers below are placeholders shown for
            demonstration. They become real once your stack is scored against the research
            database.
          </>
        )}
      </p>
    </div>
  );
}
