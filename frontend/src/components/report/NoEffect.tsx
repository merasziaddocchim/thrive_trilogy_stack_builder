// CLAIMS_COMPLIANCE §4h — nutrients the body needs, where trials of taking extra found no effect.
//
// NOT AN ACTION SECTION: no coloured border, no pill, nothing to do. And nothing behind a tap: a
// reader who sees only "no effect" could stop something they need, so who the trials did and did not
// study is shown with the finding. All wording comes from the backend.
import type { ReportResponse } from '@/lib/types';
import { TierBadge, TierDisclosure } from '@/components/ui/EvidenceTier';
import { LimitNote } from './DoseNotice';
import { SourceList } from './SourceList';

export function NoEffect({ data }: { data: ReportResponse['no_effect'] }) {
  if (!data || data.items.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-700 text-headline">{data.heading}</h2>
      <p className="mt-1.5 text-sm text-body">{data.description}</p>
      <ul className="mt-3 space-y-3">
        {data.items.map((n) => (
          <li key={n.compound_id} className="rounded-lg border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-700 text-headline">{n.compound}</h3>
              <span className="flex shrink-0 flex-col items-end gap-1.5">
                {n.monthly_cost !== null && (
                  <span className="nums-tabular font-700 text-headline">
                    ${n.monthly_cost}
                    <span className="text-xs font-500 text-muted">/mo</span>
                  </span>
                )}
                <TierBadge tier={n.evidence_tier} />
              </span>
            </div>
            <p className="mt-2 text-body">{n.finding}</p>
            <p className="mt-2 text-sm text-body">
              {n.context}{' '}
              {n.reference.url && (
                <a href={n.reference.url} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
                  {n.reference.label}
                </a>
              )}
            </p>
            <LimitNote note={n.limit_note} className="mt-2" />
            <div className="mt-3 border-t border-border pt-3">
              <TierDisclosure
                tier={n.evidence_tier}
                rationale={n.tier_rationale}
                lastReviewed={n.last_reviewed}
                reviewer={n.reviewer_name}
              />
              <SourceList sources={n.sources} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
