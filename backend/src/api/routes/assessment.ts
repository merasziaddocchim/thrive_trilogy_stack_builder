import { Router } from 'express';
import { z } from 'zod';
import { createAssessmentSession, getAssessmentSession } from '../services/session-repository.js';
import { assembleAssessment, SAFETY_ANSWERS, type StoredIntake } from '../services/assessment-service.js';
import { dbEvidenceProvider } from '../services/repository.js';
import { ClaimComplianceError } from '../../compliance/claim-guard.js';
import { GOAL_TAGS, isGoalTag } from '../../db/goals.js';
import { normalizeUnit } from '../../intake-parser/index.js';
import { DOSE_BASES } from '../../compliance/elemental-dose.js';
import { iuToMg } from '../../shared/iu.js';
import { readEmailConfig, type EmailConfig } from '../../config/email.js';
import { SendLimits } from '../services/email-limits.js';
import { createEmailHandler } from './report-email.js';
import {
  MAX_DOSE_AMOUNT,
  MAX_INTAKE_CHARS,
  MAX_MONTHLY_DOLLARS,
  MAX_STACK_ITEMS,
} from '../../shared/input-limits.js';

// API contract from TECH_DOCS §6. Zod validates request bodies (the repo's locked validator).
export const assessmentRouter = Router();

const deliveryFormat = z.enum([
  'standard_capsule',
  'liposomal',
  'sublingual',
  'powder',
  'injectable',
]);

const dollars = z.number().nonnegative().max(MAX_MONTHLY_DOLLARS);

const stackItemSchema = z.object({
  // Registry ids are GUIDs. Anything else used to reach the database, fail there, and come back
  // as "service unavailable".
  compound_id: z.guid().nullable().optional(),
  canonical_name: z.string().max(MAX_INTAKE_CHARS).nullable().optional(),
  dose: z
    .object({ amount: z.number().positive().max(MAX_DOSE_AMOUNT), unit: z.string().max(20) })
    .nullable()
    .optional(),
  delivery_format: deliveryFormat.nullable().optional(),
  monthly_price: dollars.nullable().optional(),
  // §4g: for minerals, whether the dose counts the mineral itself. Missing means not confirmed.
  dose_basis: z.enum(DOSE_BASES).nullable().optional(),
});

export const assessmentSchema = z.object({
  stack_items: z.array(stackItemSchema).max(MAX_STACK_ITEMS),
  user_profile: z
    .object({
      // A CANONICAL GOAL TAG (db/goals.ts) or null — never a display label. Validated rather
      // than accepted-and-ignored: this field used to be `z.string()`, so the frontend's
      // 'Healthy aging' was stored verbatim, never matched any `goal_tag`, and every user was
      // silently scored against an arbitrary parameter row. An unknown value is now a 400.
      //
      // Null is legitimate and distinct from invalid: "Not sure yet" and "Simplifying my
      // stack" are Priority-screen choices that name no outcome.
      priority_goal: z
        .string()
        .refine(isGoalTag, {
          message: `priority_goal must be one of: ${GOAL_TAGS.join(', ')}`,
        })
        .nullable()
        .optional(),
      // zod strips what is not listed here, WITHOUT an error. These two were missing until
      // 2026-12-31, so the answers to two of the audit's questions were collected, sent, and
      // discarded. `routine` and `audit_focus` were never used, and the app stopped asking on
      // 2027-01-02. An older open page may still send them; they are stripped.
      monthly_spend: z
        .object({ low: dollars, high: dollars.positive() })
        .refine((r) => r.low <= r.high, { message: 'monthly_spend.low must not exceed high' })
        .nullable()
        .optional(),
      safety_flag: z.enum(SAFETY_ANSWERS).nullable().optional(),
    })
    .partial()
    .optional(),
});

/**
 * Normalize a dose to milligrams (the unit the scoring engine works in), or null when it
 * cannot be expressed in milligrams.
 *
 * `iu` RETURNS NULL for every compound without its own factor (shared/iu.ts; vitamin D has one),
 * and the item goes to confirmation unscored. International Units are a
 * measure of biological activity, not mass: the mg equivalent differs per substance (and per
 * isomer), so there is no conversion to apply here. This previously fell through to
 * `return dose.amount`, silently scoring "5000 IU" as 5000 mg — a claim about a dose the user
 * never gave. An unconvertible dose is missing data, and missing data must stay missing.
 *
 * Anything else unrecognized is treated the same way, for the same reason: the old trailing
 * `return dose.amount` made every unknown unit mean milligrams by default.
 */
export function toMg(
  dose: { amount: number; unit: string } | null | undefined,
  compoundId?: string | null,
): number | null {
  if (!dose) return null;
  const u = normalizeUnit(dose.unit);
  if (u === 'mg') return dose.amount;
  if (u === 'g') return dose.amount * 1000;
  if (u === 'mcg') return dose.amount / 1000;
  if (u === 'iu') return iuToMg(compoundId, dose.amount); // null unless this compound has a fixed factor
  return null; // unrecognized → not expressible in mg; do not guess.
}

/**
 * The validated body as the intake that gets stored. Separate from the handler so a test can
 * check that every answer survives the trip without needing a database.
 */
export function toStoredIntake(body: z.infer<typeof assessmentSchema>): StoredIntake {
  const profile = body.user_profile;
  return {
    stackItems: body.stack_items.map((s) => ({
      compoundId: s.compound_id ?? null,
      labelDoseMg: toMg(s.dose, s.compound_id),
      deliveryFormat: s.delivery_format ?? null,
      pricePaid: s.monthly_price ?? null,
      doseBasis: s.dose_basis ?? null,
    })),
    // No stated outcome priority stays NULL. It used to default to the string 'general', which is
    // not a goal_tag, matched nothing, and was indistinguishable downstream from a real goal that
    // simply had no parameter row.
    goalTag: profile?.priority_goal ?? null,
    monthlySpend: profile?.monthly_spend ?? null,
    safetyAnswer: profile?.safety_flag ?? null,
  };
}

// POST /assessment -> { assessment_id }
assessmentRouter.post('/', async (req, res) => {
  const parsed = assessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'invalid_body', issues: parsed.error.issues });
  }
  try {
    const assessmentId = await createAssessmentSession(toStoredIntake(parsed.data));
    return res.status(201).json({ assessment_id: assessmentId });
  } catch {
    // The durable save failed (DB unreachable / pool exhausted). Never pretend it succeeded —
    // return a clear 503 (not a raw 500) so the client can tell the user to retry.
    return res.status(503).json({
      error: 'session_store_unavailable',
      message: "We couldn't save your assessment right now. Please try again in a moment.",
    });
  }
});

type Outputs = Awaited<ReturnType<typeof assembleAssessment>>;
type Loaded =
  | { ok: true; outputs: Outputs }
  | { ok: false; status: number; body: { error: string; message?: string; detail?: string } };

async function loadOutputs(id: string): Promise<Loaded> {
  // Load the session. A DB read failure is a 503 (transient); a missing/expired session is a
  // 404 (sessions are kept 48 hours) — never a raw 500, never silent.
  let intake;
  try {
    intake = await getAssessmentSession(id);
  } catch {
    return {
      ok: false,
      status: 503,
      body: {
        error: 'session_store_unavailable',
        message: "We couldn't load your assessment right now. Please try again in a moment.",
      },
    };
  }
  if (!intake) {
    return {
      ok: false,
      status: 404,
      body: {
        error: 'session_not_found',
        message:
          "This assessment wasn't found or has expired. Sessions are kept for 48 hours — please start a new audit.",
      },
    };
  }
  try {
    return { ok: true, outputs: await assembleAssessment(intake, dbEvidenceProvider) };
  } catch (err) {
    if (err instanceof ClaimComplianceError) {
      // A compound reached serialization without tier/sources — refuse to serve it (CLAIMS §4).
      return { ok: false, status: 422, body: { error: 'claim_not_compliant', detail: err.message } };
    }
    // Most likely the DB is unreachable or unseeded — the frontend treats this as a fallback.
    return { ok: false, status: 503, body: { error: 'scoring_unavailable' } };
  }
}

// Read on first use, not at import: dotenv has run by then, and tests can import this file with no
// environment at all.
let emailConfig: EmailConfig | undefined;
const getEmailConfig = () => (emailConfig ??= readEmailConfig(process.env));
let sendLimits: SendLimits | undefined;
const getSendLimits = () => (sendLimits ??= new SendLimits(getEmailConfig().copy?.dailyLimit ?? 0));

// GET /assessment/:id/preview
assessmentRouter.get('/:id/preview', async (req, res) => {
  const loaded = await loadOutputs(req.params.id);
  return loaded.ok ? res.json(loaded.outputs.preview) : res.status(loaded.status).json(loaded.body);
});

// GET /assessment/:id/report
assessmentRouter.get('/:id/report', async (req, res) => {
  const loaded = await loadOutputs(req.params.id);
  if (!loaded.ok) return res.status(loaded.status).json(loaded.body);
  const { copy, updates } = getEmailConfig();
  // Tells the page what it may offer, so it never shows a form that cannot send.
  return res.json({
    ...loaded.outputs.report,
    email_options: { copy: copy !== null, updates: updates !== null },
  });
});

// POST /assessment/:id/email -> { sent: true, updates }
assessmentRouter.post(
  '/:id/email',
  createEmailHandler({
    config: getEmailConfig,
    limits: getSendLimits,
    siteUrl: () => (process.env.SITE_URL?.trim() || 'https://app.thrivetrilogy.com').replace(/\/+$/, ''),
    loadReport: async (id) => {
      const loaded = await loadOutputs(id);
      return loaded.ok ? { ok: true, report: loaded.outputs.report } : loaded;
    },
  }),
);
