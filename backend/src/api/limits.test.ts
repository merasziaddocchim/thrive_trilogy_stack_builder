// What the API refuses, checked against the real app. None of these requests reaches a database:
// they are turned away first, which is the point.
process.env.DATABASE_URL ??= 'postgres://user:pass@localhost:5432/db';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import express from 'express';
import { rateLimit } from './middleware/rate-limit.js';
import { assessmentSchema } from './routes/assessment.js';
import { intakeBodySchema } from './routes/intake.js';
import { HeuristicExtractor } from '../intake-parser/extractor.js';
import { MAX_DOSE_AMOUNT, MAX_INTAKE_CHARS, MAX_STACK_ITEMS } from '../shared/input-limits.js';

async function listen(app: express.Express) {
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() };
}
const post = (url: string, body: string) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });

test('a bad or oversized request gets a short JSON answer, never a page or a stack trace', async () => {
  const { createApp } = await import('../app.js');
  const { base, close } = await listen(createApp());
  try {
    for (const [body, status] of [
      ['{bad json', 400],
      [JSON.stringify({ text: 'a'.repeat(200_000) }), 413],
      [JSON.stringify({ text: 'a'.repeat(MAX_INTAKE_CHARS + 1) }), 400],
    ] as const) {
      const res = await post(`${base}/intake`, body);
      const text = await res.text();
      assert.equal(res.status, status);
      assert.ok(JSON.parse(text).error);
      assert.doesNotMatch(text, /node_modules|at \w+ \(|<html/);
    }
  } finally {
    close();
  }
});

test('the app itself refuses a flood, but never the health check', async () => {
  const { createApp } = await import('../app.js');
  const { base, close } = await listen(createApp());
  try {
    const statuses = await Promise.all(Array.from({ length: 130 }, () => fetch(`${base}/nothing-here`).then((r) => r.status)));
    assert.equal(statuses.filter((s) => s === 404).length, 120);
    assert.equal(statuses.filter((s) => s === 429).length, 10);
    assert.equal((await fetch(`${base}/health`)).status, 200);
  } finally {
    close();
  }
});

test('the limit is per visitor and starts again after a minute', async () => {
  let t = 1_000_000;
  const app = express();
  app.use(rateLimit(2, () => t));
  app.get('/', (_req, res) => res.json({}));
  const { base, close } = await listen(app);
  const get = (ip: string) => fetch(base, { headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': `${Math.random()}` } });
  try {
    assert.deepEqual([(await get('a')).status, (await get('a')).status], [200, 200]);
    t += 20_000;
    const refused = await get('a');
    assert.equal(refused.status, 429, 'a made-up x-forwarded-for does not help');
    assert.equal(refused.headers.get('retry-after'), '40');
    assert.equal((await get('b')).status, 200, 'another visitor is not affected');
    t += 40_000;
    assert.equal((await get('a')).status, 200);
  } finally {
    close();
  }
});

test('impossible values are refused, and ordinary ones are not', () => {
  const ok = (item: object, profile: object = {}) =>
    assessmentSchema.safeParse({ stack_items: [item], user_profile: profile }).success;
  const id = 'c0000000-0000-4000-8000-000000000001';
  assert.ok(ok({ compound_id: id, dose: { amount: 250, unit: 'mg' }, monthly_price: 0 }, { monthly_spend: { low: 0, high: 25 } }));
  assert.ok(ok({ compound_id: null, dose: null, monthly_price: null }));
  for (const bad of [
    { dose: { amount: -5, unit: 'mg' } },
    { dose: { amount: 0, unit: 'mg' } },
    { dose: { amount: MAX_DOSE_AMOUNT + 1, unit: 'mg' } },
    { monthly_price: -1 },
    { monthly_price: 1e9 },
    { compound_id: 'not-an-id' },
    { compound_id: "x' OR 1=1" },
  ]) assert.ok(!ok(bad), JSON.stringify(bad));
  assert.ok(!ok({}, { monthly_spend: { low: 0, high: 1e9 } }));
  const many = (n: number) => assessmentSchema.safeParse({ stack_items: Array(n).fill({ compound_id: id }) }).success;
  assert.ok(many(MAX_STACK_ITEMS) && !many(MAX_STACK_ITEMS + 1));
});

test('the parser asks for a dose, rather than believing an impossible one', async () => {
  for (const line of ['NMN 99999999999999999999 mg $99999999999', 'NMN 9999999999', 'NMN 5000000 mg three times a day']) {
    const [item] = await new HeuristicExtractor().extract(line, []);
    assert.equal(item.dose, null, line);
    assert.equal(item.unitlessAmount ?? null, null, line);
    assert.equal(item.monthlyPrice, null, line);
  }
  const [real] = await new HeuristicExtractor().extract('Vitamin D3 100,000 IU $12', []);
  assert.deepEqual([real.dose, real.monthlyPrice], [{ amount: 100000, unit: 'iu' }, 12]);
});

test('the longest text we accept is read quickly, whatever is in it', async () => {
  const fill = (s: string) => s.repeat(Math.ceil(MAX_INTAKE_CHARS / s.length)).slice(0, MAX_INTAKE_CHARS);
  for (const s of ['1', '(', 'a', 'a ', '1,111', 'NMN 250 mg, ']) {
    const started = performance.now();
    await new HeuristicExtractor().extract(fill(s), []);
    assert.ok(performance.now() - started < 1500, `slow on ${JSON.stringify(s)}`);
  }
});

test('the page and the API agree on the limits', () => {
  const constants = readFileSync(new URL('../../../frontend/src/lib/constants.ts', import.meta.url), 'utf8').replace(/_/g, '');
  assert.ok(constants.includes(`MAXSTACKCHARS = ${MAX_INTAKE_CHARS};`));
  assert.ok(constants.includes(`MAXDOSEAMOUNT = ${MAX_DOSE_AMOUNT};`));
  assert.ok(intakeBodySchema.safeParse({ text: 'a'.repeat(MAX_INTAKE_CHARS) }).success);
});
