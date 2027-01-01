// Email settings. All optional: with none set the app runs as before and the report page does not
// offer to send anything. A bad value switches the feature off with a log line. It never stops the
// server, because a typo in an email key must not take the whole app down.
import { z } from 'zod';

export interface EmailConfig {
  /** MailerSend: emails a person the report they asked for. Null = not offered. */
  copy: { apiKey: string; from: string; dailyLimit: number } | null;
  /** MailerLite: the updates list. Null = the checkbox is not shown. */
  updates: { apiKey: string; groupId: string } | null;
}

/** MailerSend's free plan allows 100 API requests a day. Staying under it lets us say so nicely. */
const DEFAULT_DAILY_LIMIT = 80;

export function readEmailConfig(
  source: Record<string, string | undefined>,
  warn: (message: string) => void = console.warn,
): EmailConfig {
  const get = (name: string) => source[name]?.trim() || null;

  const sendKey = get('MAILERSEND_API_KEY');
  const from = get('MAIL_FROM') ?? 'reports@thrivetrilogy.com';
  let copy: EmailConfig['copy'] = null;
  if (sendKey) {
    if (z.string().email().safeParse(from).success) {
      const limit = Number(get('EMAIL_DAILY_LIMIT') ?? DEFAULT_DAILY_LIMIT);
      copy = {
        apiKey: sendKey,
        from,
        dailyLimit: Number.isInteger(limit) && limit > 0 ? limit : DEFAULT_DAILY_LIMIT,
      };
    } else {
      warn('[email] MAIL_FROM is not an email address. Report emails are off.');
    }
  }

  const listKey = get('MAILERLITE_API_KEY');
  const groupId = get('MAILERLITE_GROUP_ID');
  if (Boolean(listKey) !== Boolean(groupId)) {
    warn('[email] Set both MAILERLITE_API_KEY and MAILERLITE_GROUP_ID. The updates box is off.');
  }
  // The box lives on the same form, so there is no list without the report email.
  return { copy, updates: copy && listKey && groupId ? { apiKey: listKey, groupId } : null };
}
