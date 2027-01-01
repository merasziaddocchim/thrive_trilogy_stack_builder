// Living with a server that sleeps (TECH_DOCS §5).
//
// Render puts the free server to sleep after 15 quiet minutes. The next request waits while it wakes:
// 15.6 seconds when measured on 2027-01-01, and up to a minute according to Render. So the audit wakes
// it as soon as it is opened, and a page that is still waiting says why.
//
// No React and no "@/" imports here: backend/src/api/server-wake.test.ts runs this file directly.

/** A little under Render's 15 minutes, so "recently" never means "asleep by now". */
const AWAKE_FOR_MS = 14 * 60_000;
const WAKE_AGAIN_AFTER_MS = 10_000;
/** Longer than the slowest wake-up, after which the page shows its own error. */
export const GIVE_UP_AFTER_MS = 75_000;
const RETRY_DELAYS_MS = [2_000, 5_000, 10_000];
/** Refused or not ready. Nothing was done with the request, or it is safe to send again. */
const TRY_AGAIN = new Set([429, 502, 503, 504]);

let lastAnswer = -Infinity;
let lastWake = -Infinity;

export const serverIsAwake = (): boolean => Date.now() - lastAnswer < AWAKE_FOR_MS;

/** Wakes the server and its database. Cheap to call often: it does nothing when that is not needed. */
export function wakeServer(base: string): void {
  if (!base || serverIsAwake() || Date.now() - lastWake < WAKE_AGAIN_AFTER_MS) return;
  lastWake = Date.now();
  fetch(`${base}/health/db`, { cache: 'no-store' }).then(
    (res) => {
      if (res.ok) lastAnswer = Date.now();
    },
    () => {}, // Nobody asked for this request, so nobody is told that it failed.
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * fetch() that tries again when the server refuses or cannot be reached, and gives up in the end.
 *
 * A request that fails without a status is retried too. When Render refuses a request itself, the
 * answer does not carry our CORS header, so the browser hides the status and reports only a failure.
 *
 * Not for anything that must happen only once, such as sending an email.
 */
export async function fetchFromServer(url: string, init: RequestInit = {}): Promise<Response> {
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), GIVE_UP_AFTER_MS);
  try {
    for (let attempt = 0; ; attempt++) {
      const last = attempt === RETRY_DELAYS_MS.length;
      try {
        const res = await fetch(url, { ...init, signal: giveUp.signal });
        if (!TRY_AGAIN.has(res.status)) {
          lastAnswer = Date.now();
          return res;
        }
        if (last) return res;
      } catch (err) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (last || offline || giveUp.signal.aborted) throw err;
      }
      await wait(RETRY_DELAYS_MS[attempt]);
      if (giveUp.signal.aborted) throw new Error('server did not answer in time');
    }
  } finally {
    clearTimeout(timer);
  }
}
