// Turns away a visitor who sends far more requests than using the app could produce.
//
// Counts are per visitor and per minute, in memory, and are dropped when the minute ends. One
// Render instance runs at a time, so memory is enough; with several, each would count its own.
import type { RequestHandler } from 'express';
import { clientIp } from '../client-ip.js';

const WINDOW_MS = 60_000;
/** Stops the counter itself from being used to fill the memory. */
const MAX_TRACKED = 20_000;

export function rateLimit(perMinute: number, now: () => number = Date.now): RequestHandler {
  let windowStart = 0;
  const counts = new Map<string, number>();

  return (req, res, next) => {
    const t = now();
    if (t - windowStart >= WINDOW_MS || counts.size >= MAX_TRACKED) {
      windowStart = t;
      counts.clear();
    }
    const ip = clientIp(req);
    const used = (counts.get(ip) ?? 0) + 1;
    counts.set(ip, used);
    if (used <= perMinute) return next();

    res.set('Retry-After', String(Math.ceil((windowStart + WINDOW_MS - t) / 1000)));
    return res.status(429).json({ error: 'too_many_requests' });
  };
}
