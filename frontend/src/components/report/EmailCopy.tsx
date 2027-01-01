'use client';
// "Keep a copy" — optional, on a report that is already open. It replaced a screen that stood in
// front of the report, asked "Where should we send your Stack Report?", and sent nothing.
//
// Rendered only when the backend says it can send (`email_options.copy`), so the page never
// offers an email that cannot arrive. The updates box is separate, unticked, and hidden when
// there is no list to join. What happens to the address: CLAIMS_COMPLIANCE §5b item 4.
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import { emailReport, type EmailResult } from '@/lib/data';
import { Button } from '@/components/ui/primitives';
import { CONTACT_EMAIL, TERMS } from '@/lib/constants';

const address = z.string().trim().max(254).email();

const PROBLEM: Record<Exclude<EmailResult['kind'], 'sent'>, string> = {
  invalid: 'Enter a valid email address.',
  expired: 'This report has expired, so it can no longer be emailed.',
  limit: 'That’s as many copies as we can send for now. Please try again tomorrow.',
  failed: 'We couldn’t send it just now. Please try again.',
};

export function EmailCopy({ assessmentId, offerUpdates }: { assessmentId: string; offerUpdates: boolean }) {
  const [email, setEmail] = useState('');
  const [updates, setUpdates] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<EmailResult | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!address.safeParse(email).success) {
      setResult({ kind: 'invalid' });
      return;
    }
    setSending(true);
    setResult(null);
    setResult(await emailReport(assessmentId, email.trim(), offerUpdates && updates));
    setSending(false);
  }

  return (
    <section className="mt-6 rounded-lg border border-border bg-surface p-5">
      <h2 className="text-lg font-700 text-headline">Keep a copy</h2>

      {result?.kind === 'sent' ? (
        <div role="status" className="mt-2 space-y-2 text-sm text-body">
          <p>
            Your {TERMS.report} is on its way. If it isn&apos;t there in a few minutes, check your
            spam folder.
          </p>
          {result.updates === 'confirm' && (
            <p>You&apos;ll also get a separate email asking you to confirm that you want updates.</p>
          )}
          {result.updates === 'added' && <p>You&apos;re on the updates list too.</p>}
          {result.updates === 'failed' && (
            <p>We couldn&apos;t add you to the updates list, so you won&apos;t get those.</p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="mt-1.5 text-sm text-body">
            This page stops working 48 hours after you created it. We can email you the findings.
          </p>
          <label htmlFor="copy-email" className="mt-4 block text-sm font-600 text-body">
            Email address
          </label>
          <div className="mt-1 flex flex-col gap-3 sm:flex-row">
            <input
              id="copy-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-invalid={result?.kind === 'invalid'}
              aria-describedby={result ? 'copy-email-problem' : undefined}
              className="min-h-[48px] w-full rounded-lg border border-border bg-surface px-4 py-3 text-base text-headline focus:border-accent"
            />
            <Button type="submit" disabled={sending} className="shrink-0">
              {sending ? 'Sending…' : 'Email me a copy'}
            </Button>
          </div>
          {result && (
            <p id="copy-email-problem" role="alert" className="mt-2 text-sm font-600 text-stop">
              {PROBLEM[result.kind]}
            </p>
          )}

          {offerUpdates && (
            <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-body">
              <input
                type="checkbox"
                checked={updates}
                onChange={(e) => setUpdates(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-accent"
              />
              Also send me occasional updates from Thrive Trilogy. I can unsubscribe at any time.
            </label>
          )}

          <p className="mt-3 text-xs text-muted">
            We use your address to send this copy and don&apos;t save it with your report. See our{' '}
            <Link href="/privacy-policy" className="underline underline-offset-2">
              Privacy Policy
            </Link>
            , or ask us at {CONTACT_EMAIL}.
          </p>
        </form>
      )}
    </section>
  );
}
