// The promises the email feature makes, checked through the real handler and the real report
// builder. Only the two outside services are replaced.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createEmailHandler, type LoadedReport } from './report-email.js';
import { renderReportEmail } from '../services/report-email.js';
import { SendLimits } from '../services/email-limits.js';
import { readEmailConfig, type EmailConfig } from '../../config/email.js';
import { assembleAssessment, type EvidenceProvider, type ResolvedEvidence, type StoredIntake } from '../services/assessment-service.js';
import { REPORT_DISCLAIMER } from '../../compliance/report-copy.js';
import { SEED_COMPOUND_IDS as C } from '../../db/seed-data.js';

const ADDRESS = 'someone.private@example.com';
const URL_ = 'https://app.thrivetrilogy.com/report/abc';
const CONFIG: EmailConfig = {
  copy: { apiKey: 'send-key', from: 'reports@thrivetrilogy.com', dailyLimit: 80 },
  updates: { apiKey: 'list-key', groupId: 'g1' },
};

const evidence = (over: Partial<ResolvedEvidence>): ResolvedEvidence => ({
  canonicalName: 'NMN', goalTag: 'metabolic_health', rangeLowMg: 250, rangeHighMg: 500,
  bioavailabilityAdjustmentFactor: 1, evidenceTier: 'C_limited', directionOfEvidence: 'positive',
  contributingSourceIds: ['s1'], tierRationale: 'Two small trials.', lastReviewed: '2026-07-20',
  reviewerName: 'Ziad Meras', sourceShortName: 'Yoshino M, et al.', ...over,
});
const provider: EvidenceProvider = {
  async resolve(ids) {
    const known: Record<string, ResolvedEvidence> = {
      [C.nmn]: evidence({}),
      [C.berberine]: evidence({ canonicalName: 'Berberine <b>', rangeLowMg: 900, rangeHighMg: 1500, evidenceTier: 'A_strong' }),
    };
    return new Map(ids.filter((i) => known[i]).map((i) => [i, known[i]]));
  },
  async unreviewed(ids) {
    return ids.filter((i) => i === 'creatine').map((compoundId) => ({ compoundId, canonicalName: 'Creatine' }));
  },
  async interactions() { return []; },
};
const item = (compoundId: string, labelDoseMg: number, pricePaid: number | null = 40) =>
  ({ compoundId, labelDoseMg, deliveryFormat: 'standard_capsule' as const, pricePaid });
const reportFor = async (over: Partial<StoredIntake> = {}) =>
  (await assembleAssessment(
    { goalTag: 'healthy_aging', stackItems: [item(C.nmn, 200), item(C.berberine, 1000), item('creatine', 5000)], ...over },
    provider,
  )).report;

// ---- what the email says ---------------------------------------------------------------------
test('the email carries the findings, the disclaimer and the full tier disclosure', async () => {
  const { text, html, subject } = renderReportEmail(await reportFor({ safetyAnswer: 'yes' }), URL_);
  assert.equal(subject, 'Your Stack Report');
  for (const body of [text, html.replace(/&#39;/g, "'")]) {
    assert.ok(body.includes(REPORT_DISCLAIMER));
    assert.match(body, /Talk to a physician before changing your stack/);
    assert.match(body, /20% below the range used in human research/);
    assert.match(body, /Evidence Tier C\. Two small trials\. Last reviewed 2026-07-20 by Ziad Meras\./);
    assert.match(body, /cover 2 of the 3 compounds you entered/);
    assert.match(body, /Creatine/);
    assert.doesNotMatch(body, /undefined|null|NaN|\[object/);
  }
  assert.ok(text.indexOf(REPORT_DISCLAIMER) < text.indexOf('/100'), 'the disclaimer comes before the score');
  assert.ok(text.indexOf('Its Evidence Tier and dose range below') < text.indexOf('Evidence Tier C.'), '"below" must be true');
});

test('the only link is the report itself: no products, bundles or articles', async () => {
  const report = await reportFor();
  assert.ok(report.start_section.tier3.length > 0 && report.article_links.related_reading.length > 0, 'there IS something to leave out');
  const { text, html } = renderReportEmail(report, URL_);
  assert.deepEqual([...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), [URL_]);
  assert.deepEqual(text.match(/https?:\/\/\S+/g), [URL_]);
  assert.doesNotMatch(text, /Renue|NMNBio|partiQlar/);
});

test('nothing scored reads "Not scored", never a zero or a waste figure', async () => {
  const { text } = renderReportEmail(await reportFor({ stackItems: [item('creatine', 5000)] }), URL_);
  assert.match(text, /Not scored/);
  assert.doesNotMatch(text, /\/100|\$/);
});

test('names are escaped in the HTML', async () => {
  const { html } = renderReportEmail(await reportFor(), URL_);
  assert.ok(html.includes('Berberine &lt;b&gt;') && !html.includes('Berberine <b>'));
});

// ---- the endpoint ------------------------------------------------------------------------------
interface Call { url: string; key: string | null; body: Record<string, unknown> }
async function setup(opts: {
  config?: EmailConfig; loaded?: LoadedReport; perDay?: number;
  reply?: (url: string) => Response;
} = {}) {
  const calls: Call[] = [];
  const logs: string[] = [];
  const limits = new SendLimits(opts.perDay ?? 80);
  const loaded = opts.loaded ?? { ok: true as const, report: await reportFor() };
  const app = express();
  app.use(express.json());
  app.post('/assessment/:id/email', createEmailHandler({
    config: () => opts.config ?? CONFIG,
    limits: () => limits,
    siteUrl: () => 'https://app.thrivetrilogy.com',
    loadReport: async () => loaded,
    log: (m) => logs.push(m),
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, key: new Headers(init.headers).get('authorization'), body: JSON.parse(String(init.body)) });
      return opts.reply?.(url) ?? new Response(JSON.stringify({ data: { status: 'unconfirmed' } }), { status: 200 });
    }) as unknown as typeof fetch,
  }));
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const ask = async (body: unknown, id = 'abc', ip = '1.1.1.1') => {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/assessment/${id}/email`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  return { ask, calls, logs, close: () => server.close() };
}
const isList = (c: Call) => c.url.includes('mailerlite');

test('without the box ticked, only the report is sent and no list is touched', async () => {
  for (const body of [{ email: ADDRESS }, { email: ADDRESS, updates: false }]) {
    const t = await setup();
    try {
      assert.deepEqual(await t.ask(body), { status: 200, body: { sent: true, updates: null } });
      assert.equal(t.calls.length, 1);
      const [send] = t.calls;
      assert.equal(send.url, 'https://api.mailersend.com/v1/email');
      assert.equal(send.key, 'Bearer send-key');
      assert.deepEqual(send.body.to, [{ email: ADDRESS }]);
      assert.deepEqual(send.body.settings, { track_clicks: false, track_opens: false, track_content: false });
      assert.match(String(send.body.text), /https:\/\/app\.thrivetrilogy\.com\/report\/abc/);
    } finally { t.close(); }
  }
});

test('with the box ticked, the list gets the address and NOTHING else', async () => {
  const t = await setup();
  try {
    assert.deepEqual((await t.ask({ email: ADDRESS, updates: true })).body, { sent: true, updates: 'confirm' });
    const list = t.calls.filter(isList);
    assert.equal(list.length, 1);
    assert.deepEqual(list[0].body, { email: ADDRESS, groups: ['g1'], resubscribe: true });
  } finally { t.close(); }
});

test('if the report is not sent, we say so, add nobody to the list, and log no address', async () => {
  const t = await setup({
    reply: () => new Response(JSON.stringify({ message: `bad ${ADDRESS} #MS42207`, errors: {} }), { status: 422 }),
  });
  try {
    assert.deepEqual(await t.ask({ email: ADDRESS, updates: true }), { status: 502, body: { error: 'email_not_sent' } });
    assert.equal(t.calls.filter(isList).length, 0);
    assert.match(t.logs.join(), /HTTP 422 #MS42207/);
    assert.ok(!t.logs.join().includes('example.com'), 'the address must never reach a log');
    // A failed send does not use up the person's tries.
    for (let i = 0; i < 6; i++) assert.equal((await t.ask({ email: ADDRESS })).status, 502);
  } finally { t.close(); }
});

test('a list failure is reported beside a successful send', async () => {
  const t = await setup({ reply: (url) => new Response(`{"m":"${ADDRESS}"}`, { status: url.includes('mailerlite') ? 500 : 202 }) });
  try {
    assert.deepEqual(await t.ask({ email: ADDRESS, updates: true }), { status: 200, body: { sent: true, updates: 'failed' } });
    assert.ok(!t.logs.join().includes('example.com'));
  } finally { t.close(); }
});

test('nothing is sent for a bad address, a missing report, or when email is not set up', async () => {
  const gone = { ok: false as const, status: 404, body: { error: 'session_not_found' } };
  for (const [opts, body, status] of [
    [{}, { email: 'not-an-address' }, 400],
    [{}, { email: 'a@b.co, c@d.co' }, 400],
    [{}, { email: ADDRESS, updates: 'yes' }, 400],
    [{ loaded: gone }, { email: ADDRESS }, 404],
    [{ config: { copy: null, updates: null } }, { email: ADDRESS }, 503],
  ] as const) {
    const t = await setup(opts);
    try {
      assert.equal((await t.ask(body)).status, status, JSON.stringify(body));
      assert.equal(t.calls.length, 0);
    } finally { t.close(); }
  }
});

test('limits: 3 per report, 5 per visitor, and a daily total', async () => {
  const t = await setup({ perDay: 9 });
  try {
    const status = async (id: string, ip: string) => (await t.ask({ email: ADDRESS }, id, ip)).status;
    assert.deepEqual([await status('a', '1'), await status('a', '2'), await status('a', '3'), await status('a', '4')], [200, 200, 200, 429]);
    assert.deepEqual([await status('b', '9'), await status('b', '9'), await status('b', '9'), await status('c', '9'), await status('c', '9'), await status('d', '9')], [200, 200, 200, 200, 200, 429]);
    assert.deepEqual([await status('e', '10'), await status('f', '11')], [200, 429], 'the ninth is the last of the day');
    assert.equal(t.calls.length, 9);
  } finally { t.close(); }
});

test('limits start again the next day', () => {
  let now = new Date('2027-01-01T23:59:00Z');
  const limits = new SendLimits(1, () => now);
  assert.ok(limits.take('a', 'x'));
  assert.equal(limits.take('b', 'y'), false);
  now = new Date('2027-01-02T00:01:00Z');
  assert.ok(limits.take('b', 'y'));
});

// ---- settings ------------------------------------------------------------------------------------
test('email stays off, and the server stays up, when settings are missing or wrong', () => {
  const warnings: string[] = [];
  const read = (e: Record<string, string>) => readEmailConfig(e, (m) => warnings.push(m));
  assert.deepEqual(read({}), { copy: null, updates: null });
  assert.deepEqual(read({ MAILERSEND_API_KEY: '', MAIL_FROM: '', MAILERLITE_API_KEY: '' }), { copy: null, updates: null });
  assert.equal(warnings.length, 0, 'not set up yet is normal, not a warning');
  assert.equal(read({ MAILERSEND_API_KEY: 'k', MAIL_FROM: 'reports' }).copy, null);
  assert.equal(read({ MAILERSEND_API_KEY: 'k', MAILERLITE_API_KEY: 'l' }).updates, null);
  assert.equal(warnings.length, 2);
  assert.ok(!warnings.join().includes("'k'"));
  assert.deepEqual(read({ MAILERSEND_API_KEY: ' k ', EMAIL_DAILY_LIMIT: 'lots' }).copy, {
    apiKey: 'k', from: 'reports@thrivetrilogy.com', dailyLimit: 80,
  });
  // A list without the report email has no form to live on.
  assert.equal(read({ MAILERLITE_API_KEY: 'l', MAILERLITE_GROUP_ID: 'g' }).updates, null);
});
