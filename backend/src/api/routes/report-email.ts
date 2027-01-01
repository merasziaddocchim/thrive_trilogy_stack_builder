// POST /assessment/:id/email — send one person a copy of a report.
//
// The address is used for this request and then dropped: it is not written to the session, to
// any table, or to the log (CLAIMS_COMPLIANCE §5b item 4).
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { EmailConfig } from '../../config/email.js';
import type { ReportResponse } from '../services/report-builder.js';
import type { SendLimits } from '../services/email-limits.js';
import { renderReportEmail } from '../services/report-email.js';
import { addToUpdates, sendReportEmail } from '../services/email-providers.js';

export const emailRequestSchema = z.object({
  email: z.string().trim().max(254).email(),
  /** The updates checkbox. Anything but a literal true means no. */
  updates: z.boolean().optional(),
});

/** The report, or the response to give instead. */
export type LoadedReport =
  | { ok: true; report: ReportResponse }
  | { ok: false; status: number; body: Record<string, unknown> };

export interface EmailHandlerDeps {
  config: () => EmailConfig;
  limits: () => SendLimits;
  siteUrl: () => string;
  loadReport: (id: string) => Promise<LoadedReport>;
  fetch?: typeof fetch;
  log?: (message: string) => void;
}

/**
 * The visitor's address, for the daily limit only. Render sits behind Cloudflare, which sets
 * cf-connecting-ip itself. The rest are fallbacks for local runs.
 */
export function clientIp(req: Request): string {
  const forwarded = req.get('x-forwarded-for')?.split(',')[0]?.trim();
  return req.get('cf-connecting-ip')?.trim() || forwarded || req.socket.remoteAddress || 'unknown';
}

export function createEmailHandler(deps: EmailHandlerDeps): RequestHandler {
  const log = deps.log ?? console.error;
  return async (req, res) => {
    const config = deps.config();
    if (!config.copy) return res.status(503).json({ error: 'email_unavailable' });

    const parsed = emailRequestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'invalid_email' });

    const loaded = await deps.loadReport(req.params.id);
    if (!loaded.ok) return res.status(loaded.status).json(loaded.body);

    const giveBack = deps.limits().take(req.params.id, clientIp(req));
    if (!giveBack) return res.status(429).json({ error: 'email_limit' });

    const { email, updates } = parsed.data;
    const url = `${deps.siteUrl()}/report/${encodeURIComponent(req.params.id)}`;
    try {
      await sendReportEmail(config.copy, email, renderReportEmail(loaded.report, url), deps.fetch);
    } catch (err) {
      giveBack();
      log(`[email] report not sent. ${err instanceof Error ? err.message : 'unknown error'}`);
      return res.status(502).json({ error: 'email_not_sent' });
    }

    // Only after the report went out, and only if asked. A list problem does not undo the send,
    // so it is reported beside it, never as a failure of the whole request.
    let list: 'added' | 'confirm' | 'failed' | null = null;
    if (updates === true && config.updates) {
      try {
        list = await addToUpdates(config.updates, email, deps.fetch);
      } catch (err) {
        list = 'failed';
        log(`[email] not added to updates. ${err instanceof Error ? err.message : 'unknown error'}`);
      }
    }
    return res.json({ sent: true, updates: list });
  };
}
