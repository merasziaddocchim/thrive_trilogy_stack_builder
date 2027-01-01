// The two outside services. They are kept apart on purpose:
//   MailerSend delivers the one report a person asked for. It sees the address and the report.
//   MailerLite holds the updates list. It sees the address ONLY, and only after the person ticked
//   the box. Nothing about the stack is ever sent to it.
//
// Nothing here logs an address. Provider error bodies can echo it back, so only the status and
// MailerSend's own error codes ("#MS42207") are kept.
import type { EmailConfig } from '../../config/email.js';
import type { EmailContent } from './report-email.js';

type Fetch = typeof fetch;
const TIMEOUT_MS = 10_000;

export class EmailProviderError extends Error {}

async function post(doFetch: Fetch, url: string, key: string, body: unknown, who: string): Promise<Response> {
  let res: Response;
  try {
    res = await doFetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new EmailProviderError(`${who}: no answer (${err instanceof Error ? err.name : 'error'})`);
  }
  if (!res.ok) {
    const codes = [...new Set((await res.text().catch(() => '')).match(/#MS\d+/g) ?? [])];
    throw new EmailProviderError(`${who}: HTTP ${res.status}${codes.length ? ` ${codes.join(' ')}` : ''}`);
  }
  return res;
}

export async function sendReportEmail(
  cfg: NonNullable<EmailConfig['copy']>,
  to: string,
  content: EmailContent,
  doFetch: Fetch = fetch,
): Promise<void> {
  await post(
    doFetch,
    'https://api.mailersend.com/v1/email',
    cfg.apiKey,
    {
      from: { email: cfg.from, name: 'Thrive Trilogy' },
      reply_to: { email: 'support@thrivetrilogy.com', name: 'Thrive Trilogy' },
      to: [{ email: to }],
      ...content,
      // The Privacy Policy says opens and clicks are not tracked. This is what makes it true even
      // if tracking is switched on for the whole domain.
      settings: { track_clicks: false, track_opens: false, track_content: false },
    },
    'MailerSend',
  );
}

/** 'confirm' when MailerLite is waiting for the person to confirm by email (double opt-in). */
export async function addToUpdates(
  cfg: NonNullable<EmailConfig['updates']>,
  email: string,
  doFetch: Fetch = fetch,
): Promise<'added' | 'confirm'> {
  const res = await post(
    doFetch,
    'https://connect.mailerlite.com/api/subscribers',
    cfg.apiKey,
    // `resubscribe`: without it MailerLite refuses an address that unsubscribed before. The person
    // has just ticked the box, which is the request it asks for.
    { email, groups: [cfg.groupId], resubscribe: true },
    'MailerLite',
  );
  const body = (await res.json().catch(() => null)) as { data?: { status?: string } } | null;
  return body?.data?.status === 'unconfirmed' ? 'confirm' : 'added';
}
