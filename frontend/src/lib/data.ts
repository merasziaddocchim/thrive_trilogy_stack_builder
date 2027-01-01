// =============================================================================
// DATA LAYER — live-first, fixture-fallback. This replaces the old fixture-only
// mock-api. Each function tries the real backend (lib/api.ts, TECH_DOCS §6) and falls back to
// the fixtures ONLY when no backend is configured (local dev / a preview build). A configured
// backend that fails is an error the screen must show, never a reason to substitute samples.
// Fallback results carry `isSample: true` so the UI can show the sample-data banner.
//
// lib/fixtures.ts is intentionally kept for this fallback and for tests/demos.
// =============================================================================
import * as live from './api';
import {
  FIXTURE_EXTRACTION,
  FIXTURE_PREVIEW_STATE_A,
  FIXTURE_PREVIEW_STATE_B,
  FIXTURE_REPORT,
} from './fixtures';
import type { AssessmentPayload, ExtractedItem, PreviewResponse, ReportResponse } from './types';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Surface WHY a live call failed instead of silently showing sample data. Visible in the
// browser console / Network tab, so the next diagnosis doesn't require code-reading:
//   'no_backend_configured'  → the API base URL env var isn't set on the deploy (Vercel)
//   'Failed to fetch' / TypeError → network, CORS, or a Render cold start that never answered
//   '... failed: 500' (or 503) → the backend responded with an error (e.g. DB unreachable)
function logFallback(fn: string, err: unknown): void {
  const reason = err instanceof Error ? err.message : String(err);
  // eslint-disable-next-line no-console
  console.warn(`[data] live ${fn} failed → ${reason}`, err);
}

// When NO backend URL is configured (local dev / a preview build), honestly show sample
// fixtures + the banner. But when a backend IS configured and it errored (a real save/load
// failure, an expired session, a 5xx), do NOT silently substitute sample data — that would
// hide data loss. In that case we rethrow so the screen shows a clear, retryable error.
function isNoBackendConfigured(err: unknown): boolean {
  return err instanceof Error && err.message === 'no_backend_configured';
}

/** Wraps a payload result with whether it came from fixtures (sample) or the live backend. */
export interface Sourced<T> {
  data: T;
  isSample: boolean;
}

/**
 * Intake extraction (TECH_DOCS §1a). Live POST /intake.
 *
 * Until 2027-01-01 ANY failure returned the sample stack, with nothing on screen to say so: a
 * visitor whose request failed was shown seven supplements they never typed under "Here's what
 * we found", and could go on to a real report about them.
 */
export async function extractStack(rawText: string): Promise<Sourced<ExtractedItem[]>> {
  try {
    return { data: await live.parseIntake(rawText), isSample: false };
  } catch (err) {
    logFallback('parseIntake', err);
    if (!isNoBackendConfigured(err)) throw err; // configured-backend error → let the UI show it
    await delay(700); // keep the "reading your entries" beat when falling back
    return {
      data: FIXTURE_EXTRACTION.map((i) => ({ ...i, dose: i.dose ? { ...i.dose } : null })),
      isSample: true,
    };
  }
}

/**
 * Match ONE name the user typed on the Confirm screen, using the same parser as the free-text
 * entry. Null when the lookup itself failed. This never falls back to the fixture, not even
 * with no backend: a sample compound here would silently replace the user's own correction.
 */
export async function matchName(text: string): Promise<ExtractedItem | null> {
  try {
    return (await live.parseIntake(text))[0] ?? null;
  } catch (err) {
    logFallback('matchName', err);
    return null;
  }
}

/** POST /assessment. Falls back to a local demo id so the flow still advances offline. */
export async function createAssessment(payload: AssessmentPayload): Promise<{ assessment_id: string }> {
  try {
    return await live.createAssessment(payload);
  } catch (err) {
    logFallback('createAssessment', err);
    // No backend → demo mode. A configured backend that failed to save → surface it (do not
    // pretend the save worked and proceed to a broken report).
    if (isNoBackendConfigured(err)) return { assessment_id: 'demo' };
    throw err;
  }
}

/** GET preview. `hasSpend` only selects which fixture state to show on fallback. */
export async function getPreview(
  id: string,
  opts: { hasSpend?: boolean } = {},
): Promise<Sourced<PreviewResponse>> {
  try {
    return { data: await live.getPreview(id), isSample: false };
  } catch (err) {
    logFallback('getPreview', err);
    if (!isNoBackendConfigured(err)) throw err; // configured-backend error → let the UI show it
    await delay(400);
    return { data: opts.hasSpend ? FIXTURE_PREVIEW_STATE_A : FIXTURE_PREVIEW_STATE_B, isSample: true };
  }
}

/** GET report. Falls back to the fixture report, flagged as sample. */
export async function getReport(id: string): Promise<Sourced<ReportResponse>> {
  try {
    return { data: await live.getReport(id), isSample: false };
  } catch (err) {
    logFallback('getReport', err);
    if (!isNoBackendConfigured(err)) throw err; // configured-backend error → let the UI show it
    await delay(500);
    return { data: FIXTURE_REPORT, isSample: true };
  }
}

/** What happened to an "Email me a copy" request. There is no sample fallback: it was sent or not. */
export type EmailResult =
  | { kind: 'sent'; updates: 'added' | 'confirm' | 'failed' | null }
  | { kind: 'invalid' | 'expired' | 'limit' | 'failed' };

export async function emailReport(id: string, email: string, updates: boolean): Promise<EmailResult> {
  try {
    const res = await live.emailReport(id, email, updates);
    if (res.ok) {
      const body = (await res.json()) as { updates: 'added' | 'confirm' | 'failed' | null };
      return { kind: 'sent', updates: body.updates };
    }
    const known: Record<number, 'invalid' | 'expired' | 'limit'> = { 400: 'invalid', 404: 'expired', 429: 'limit' };
    return { kind: known[res.status] ?? 'failed' };
  } catch {
    // Not logged with the error attached: a request error can carry the address.
    return { kind: 'failed' };
  }
}

// ---- Analysis staging (unchanged — pure UI pacing for the cold-start screen) ------------
export const ANALYSIS_STAGES = [
  'Organizing your entries',
  'Checking dose ranges in reviewed records',
  'Looking for ingredient overlap',
  'Preparing your Preview',
] as const;

export async function runAnalysis(
  onStage: (index: number) => void,
  opts: { perStageMs?: number; simulateError?: boolean } = {},
): Promise<void> {
  const per = opts.perStageMs ?? 1200;
  for (let i = 0; i < ANALYSIS_STAGES.length; i++) {
    onStage(i);
    await delay(per);
    if (opts.simulateError && i === 1) throw new Error('analysis_failed');
  }
}
