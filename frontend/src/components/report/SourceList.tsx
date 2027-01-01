// The papers behind a result, named and linked (CLAIMS_COMPLIANCE §5). Names come from the backend.
import type { EvidenceMeta } from '@/lib/types';

export function SourceList({ sources }: { sources: EvidenceMeta['sources'] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="mt-3 text-sm text-body">
      <p className="font-700">Sources</p>
      <ul>
        {sources.map((s) => (
          <li key={s.label} className="py-1.5">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
                {s.label}
              </a>
            ) : (
              s.label
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
