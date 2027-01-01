import { createApp } from './app.js';
import { env } from './config/env.js';
import { pgSessionRepository } from './api/services/session-repository.js';
import { sweepExpired } from './api/services/session-store.js';

// Standard Node start path (no platform lock-in). Render runs `npm start` -> `node dist/server.js`.
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`stackoptimizer-backend listening on :${env.PORT} (${env.NODE_ENV})`);
});

// Render's free server sleeps when nobody uses it, so "when it starts" is the first visit after a
// quiet spell. The hourly run covers a server that stays busy.
const SWEEP_EVERY_MS = 60 * 60 * 1000;
void sweepExpired(pgSessionRepository);
setInterval(() => void sweepExpired(pgSessionRepository), SWEEP_EVERY_MS).unref();
