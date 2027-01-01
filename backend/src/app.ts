import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './api/routes/health.js';
import { assessmentRouter } from './api/routes/assessment.js';
import { intakeRouter } from './api/routes/intake.js';
import { rateLimit } from './api/middleware/rate-limit.js';

// Express app factory - separated from server bootstrap so it can be imported in tests.
export function createApp() {
  const app = express();

  app.use(helmet());
  // env.FRONTEND_ORIGIN is a string[] of allowed origins; cors() reflects the request's
  // Origin when it matches one of them (and allows non-browser requests with no Origin).
  app.use(cors({ origin: env.FRONTEND_ORIGIN }));

  // Before the limit: Render calls this to see whether the service is alive.
  app.use('/health', healthRouter);

  // Before the body is read, so a flood is refused as cheaply as possible. A full audit takes
  // about ten requests; correcting a long list adds one per name.
  app.use(rateLimit(120));
  // The largest valid request is about 30 KB.
  app.use(express.json({ limit: '100kb' }));

  app.use('/assessment', assessmentRouter);
  app.use('/intake', intakeRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Malformed or oversized bodies, and anything unexpected. Express's own handler answers with a
  // page that includes the stack trace unless NODE_ENV is "production", so it is not relied on.
  const onError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[error]', err instanceof Error ? err.message : 'unknown');
    return res.status(status).json({ error: status === 500 ? 'server_error' : 'invalid_request' });
  };
  app.use(onError);

  return app;
}
