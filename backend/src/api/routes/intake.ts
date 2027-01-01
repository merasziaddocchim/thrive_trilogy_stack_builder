import { Router } from 'express';
import { z } from 'zod';
import { parseIntake, describeParser } from '../../intake-parser/index.js';
import { loadCompoundRefs, scoredElementalIds } from '../services/repository.js';
import { MAX_INTAKE_CHARS } from '../../shared/input-limits.js';

// Intake parsing endpoint (TECH_DOCS §1a). Feeds the frontend "Confirm What We Found" screen
// with a mixed high/low/unmatched confidence array. Not in the original §6 contract — added
// for the free-text + LLM-extraction capture method (decision logged in TECH_DOCS §1a/§8).
export const intakeRouter = Router();

export const intakeBodySchema = z.object({ text: z.string().min(1).max(MAX_INTAKE_CHARS) });

// POST /intake -> { items, notice }
intakeRouter.post('/', async (req, res) => {
  const parsed = intakeBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'invalid_body', issues: parsed.error.issues });
  }
  try {
    const compounds = await loadCompoundRefs();
    // NOTE: the default HeuristicExtractor is used here. To enable the LLM extractor, inject
    // an LlmExtractor with a configured `complete()` — a provider integration left to config
    // (FLAGGED: model/provider not specified in the governing docs).
    const items = await parseIntake(parsed.data.text, compounds);
    const asks = await scoredElementalIds(items.map((i) => i.compoundId));
    return res.json({
      // §4g: the Confirm screen asks what a mineral dose counts, only where the answer is used.
      items: items.map((i) => ({ ...i, asksElemental: i.compoundId != null && asks.has(i.compoundId) })),
      notice: describeParser(),
    });
  } catch {
    return res.status(503).json({ error: 'intake_unavailable' });
  }
});
