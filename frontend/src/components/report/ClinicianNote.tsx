// Shown when the user answered "yes" to the pregnancy, medication or condition question (CLAIMS_COMPLIANCE
// §11.4). The Safety screen promises it; until 2026-12-31 the answer never reached the report.
//
// Not SafetyFlag. That one reports a finding about two compounds in the stack, in the red used
// for Stop. This repeats what the user told us and sends them to a physician — it is not a
// finding, so it is neither red nor role="alert". The wording is claim copy and comes from the
// backend.
import { IconShield } from '@/components/ui/Icon';

export function ClinicianNote({ note }: { note: { heading: string; body: string } }) {
  return (
    <section className="flex items-start gap-3 rounded-lg border border-accent bg-accent-soft p-4">
      <span className="mt-0.5 shrink-0 text-accent">
        <IconShield className="h-5 w-5" />
      </span>
      <div>
        <h2 className="font-700 text-headline">{note.heading}</h2>
        <p className="mt-1 text-sm text-body">{note.body}</p>
      </div>
    </section>
  );
}
