// Map the client-side audit state into the POST /assessment payload (TECH_DOCS §6 shape).
// Kept separate so the request contract lives in one place.
import type { AssessmentPayload } from '@/lib/types';
import type { AuditState } from './audit-state';
import { isOpenMatch } from './open-match';

export function buildAssessmentPayload(state: AuditState): AssessmentPayload {
  return {
    stack_items: state.extracted
      // Everything the user kept, INCLUDING items we could not recognize. Those are never scored,
      // but the monthly spend range covers them too, so the backend has to know they exist before
      // it divides that range up. A blank row the user added and never filled in is not an item.
      .filter((i) => i.compoundId || i.canonicalName?.trim() || i.rawText.trim())
      .map((i) => ({
        // A guess the user has not said yes to is an item we could not recognize. It is never scored:
        // beta-alanine was once guessed to be TMG, and the report said to stop the real TMG.
        compound_id: isOpenMatch(i) ? null : i.compoundId,
        canonical_name: i.canonicalName,
        dose: i.dose,
        delivery_format: i.deliveryFormat,
        monthly_price: i.monthlyPrice,
        dose_basis: i.asksElemental ? i.doseBasis ?? null : null,
      })),
    user_profile: {
      // The TAG, not the label. Sending 'Healthy aging' here is what made every
      // assessment miss its goal_tag and fall through to an arbitrary parameter row.
      priority_goal: state.priority?.tag ?? null,
      routine: state.routine,
      monthly_spend: state.spend,
      audit_focus: state.auditFocus,
      safety_flag: state.safety,
    },
  };
}
