// How the site copes with a server that is asleep or refuses a request (TECH_DOCS §5). Runs the real
// frontend file with a fake server and a fake clock. It lives here because only the backend has a
// test runner.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const FILE = '../../../frontend/src/lib/server-wake.ts';
const { wakeServer, serverIsAwake, fetchFromServer, GIVE_UP_AFTER_MS } = (await import(new URL(FILE, import.meta.url).href)) as {
  wakeServer: (base: string) => void;
  serverIsAwake: () => boolean;
  fetchFromServer: (url: string, init?: RequestInit) => Promise<Response>;
  GIVE_UP_AFTER_MS: number;
};

const MIN = 60_000;
let clock = Date.parse('2027-01-01');
let calls: { url: string; at: number }[] = [];
const realFetch = globalThis.fetch;
type Answer = number | 'fails' | 'silent';

/** Answers in order; the last answer repeats. */
function server(...answers: Answer[]) {
  const start = Date.now();
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    const answer = answers[Math.min(calls.length, answers.length - 1)];
    calls.push({ url: String(url), at: Date.now() - start });
    if (answer === 'fails') return Promise.reject(new TypeError('Failed to fetch'));
    if (answer === 'silent') {
      return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    }
    return Promise.resolve(new Response('{}', { status: answer }));
  }) as typeof fetch;
}
const settle = () => new Promise((r) => setImmediate(r));
async function pass(ms: number) {
  for (let t = 0; t < ms; t += 500) {
    mock.timers.tick(500);
    await settle();
  }
}
async function outcome(p: Promise<Response>, ms = 2 * MIN) {
  let result: number | string = 'still waiting';
  p.then((r) => (result = r.status), (e: Error) => (result = `error: ${e.message}`));
  await settle();
  await pass(ms);
  return result;
}

beforeEach(() => {
  calls = [];
  clock += 24 * 60 * MIN; // a day later, so the server is asleep again
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: clock });
});
afterEach(() => {
  mock.timers.reset();
  globalThis.fetch = realFetch;
});

test('opening the audit wakes the server and its database, once', async () => {
  server(200);
  assert.equal(serverIsAwake(), false);
  for (let i = 0; i < 50; i++) wakeServer('https://api.test'); // one call per key pressed
  await settle();
  assert.deepEqual(calls.map((c) => c.url), ['https://api.test/health/db']);
  assert.equal(serverIsAwake(), true);
  await pass(13 * MIN);
  wakeServer('https://api.test');
  assert.equal(calls.length, 1, 'it answered recently');
  await pass(2 * MIN);
  assert.equal(serverIsAwake(), false, 'Render has put it to sleep by now');
  wakeServer('https://api.test');
  assert.equal(calls.length, 2);
});

test('a wake-up that is refused is not repeated on every key, and never throws', async () => {
  server(429);
  for (let i = 0; i < 20; i++) wakeServer('https://api.test');
  await settle();
  assert.equal(calls.length, 1);
  assert.equal(serverIsAwake(), false, 'a refusal does not mean it is awake');
  await pass(10_000);
  server('fails');
  wakeServer('https://api.test');
  await settle();
  assert.equal(calls.length, 2);
  wakeServer('');
  assert.equal(calls.length, 2, 'nothing to wake without a backend');
});

test('a refused or unreachable request is tried again, then answered', async () => {
  for (const first of [429, 502, 503, 504, 'fails'] as Answer[]) {
    calls = [];
    server(first, first, 200);
    assert.equal(await outcome(fetchFromServer('https://api.test/intake', { method: 'POST' })), 200, String(first));
    assert.deepEqual(calls.map((c) => c.at), [0, 2_000, 7_000]);
    assert.equal(serverIsAwake(), true);
  }
});

test('it gives up: after four refusals, or when the server never answers', async () => {
  server(429);
  assert.equal(await outcome(fetchFromServer('https://api.test/intake')), 429);
  assert.equal(calls.length, 4);
  calls = [];
  server('fails');
  assert.equal(await outcome(fetchFromServer('https://api.test/intake')), 'error: Failed to fetch');
  assert.equal(calls.length, 4);
  calls = [];
  server('silent');
  const slow = fetchFromServer('https://api.test/intake');
  assert.equal(await outcome(slow, GIVE_UP_AFTER_MS - 1_000), 'still waiting');
  assert.equal(await outcome(slow, 2_000), 'error: aborted');
  assert.equal(calls.length, 1);
});

test('a real answer is never asked for twice', async () => {
  for (const status of [200, 201, 400, 404, 413, 500]) {
    calls = [];
    server(status);
    assert.equal(await outcome(fetchFromServer('https://api.test/x')), status);
    assert.equal(calls.length, 1, String(status));
  }
});

test('an email request is never repeated', () => {
  const api = readFileSync(new URL('../../../frontend/src/lib/api.ts', import.meta.url), 'utf8');
  const email = api.slice(api.indexOf('function emailReport'));
  assert.match(email, /return fetch\(/);
  assert.doesNotMatch(email, /fetchFromServer/);
});
