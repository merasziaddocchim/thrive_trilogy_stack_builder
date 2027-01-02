// Report copy that the WEB page holds in the frontend and the EMAILED copy needs here.
//
// Each string is founder-approved and already on screen. It is repeated, not reworded, because
// the two apps deploy separately and share no package. report-copy.test.ts reads the frontend
// files and fails if the two ever differ.

/** CLAIMS_COMPLIANCE §5. Frontend: components/compliance/Disclaimer.tsx */
export const REPORT_DISCLAIMER =
  'This report compares your stack against published research and is for informational purposes only. It is not medical advice, has not been evaluated by the FDA, and is not intended to diagnose, treat, cure, or prevent any disease. Consult a physician before making changes to your regimen, especially if you take medication or have a medical condition.';

/** TECH_DOCS §2 Safety Modifier. Frontend: components/report/SafetyFlag.tsx */
export const SAFETY_FLAG_COPY = {
  heading: 'A combination in your stack may warrant review',
  body: 'One or more items here can act on related pathways. This report stays informational — a conversation with a qualified clinician may be appropriate before making changes.',
} as const;

/**
 * CLAIMS_COMPLIANCE §4d. Frontend: lib/constants.ts SECTION_DESCRIPTIONS. The page adds "Open each item
 * to see what the studies found." An email has nothing to open and prints it all, so that is left out.
 */
export const SECTION_COPY = {
  Stop: "Duplicate spend, and compounds the reviewed evidence doesn't support.",
  Adjust: 'Your dose is outside the range we compare with.',
  Keep: 'Your dose is inside the range we compare with.',
} as const;

/** Frontend: lib/constants.ts WASTE_NOT_ESTIMATED */
export const WASTE_NOT_ESTIMATED_COPY =
  "Not estimated. We don't have a monthly spend for the compounds we scored.";
