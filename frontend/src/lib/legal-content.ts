/**
 * Source of record for the copy rendered on this app's legal and
 * informational pages.
 *
 * Status: adapted from thrivetrilogy.com to describe what this app actually
 * collects and does. The analytics and cookie statements were corrected in
 * PR #34 (2026-08-05) and are accurate as of that date. This copy has NOT
 * been reviewed by an attorney.
 *
 * CLAIMS_COMPLIANCE.md originates every fact stated here — section 5a for
 * the legal pages, section 5b for the confirmed data-practice facts. Do not
 * state anything on these pages that section 5a or 5b does not establish.
 *
 * Open items previously carried in a rendered `note` field now live as
 * comments directly above the page object each belongs to. They are
 * internal and must never be rendered to users.
 */

import { CONTACT_EMAIL, LEGAL_EMAIL } from './constants';

export interface LegalBlock {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDoc {
  intro: string;
  blocks: LegalBlock[];
}

// Shorthand reused across pages.
const APP = 'the Thrive Trilogy Stack Optimizer';
const SITE = 'app.thrivetrilogy.com';

export const LEGAL_CONTENT: Record<string, LegalDoc> = {
  // -------------------------------------------------------------------------
  about: {
    intro: `${APP} is an audit tool for the supplements you already take. It is an extension of Thrive Trilogy's credentialed, citation-first content brand at thrivetrilogy.com.`,
    blocks: [
      {
        heading: 'What this tool does',
        paragraphs: [
          'Unlike a quiz that builds you a new stack, the Stack Optimizer starts from what you already own. You enter what you currently take, and we compare it against a human-reviewed research database to show what may be redundant, underdosed, or thinly evidenced — framed as findings, in dollar terms, not as a shopping list.',
          'The output is a Stack Report. It sorts the compounds we could check into Stop, Adjust, and Keep, lists nutrients where studies found no added benefit, and names compounds we recognize but have not reviewed yet. A separate Start section shows where to buy. When there is enough information, you also get a Spend Efficiency Index and an Estimated Annual Waste range. Every compound-level finding carries an Evidence Tier (A–D) so you can see how strong the underlying human research is.',
        ],
      },
      {
        heading: 'Who is behind it',
        paragraphs: [
          'Thrive Trilogy was founded and is run by Ziad Meras, M.Sc. Organic Chemistry. Ziad personally reviews the evidence records that feed the tool against their primary sources before they are used. Author and review credentials are shown on our methodology page.',
        ],
      },
      {
        heading: 'Our relationship to the research',
        paragraphs: [
          'We summarize published research at the mechanism and dosing level; we do not conduct clinical trials or make disease claims. This tool is informational and is not a substitute for professional medical advice.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review: confirm the specific affiliate networks/programs in use (e.g. Amazon Associates, brand-direct programs) and name them here, and confirm this aligns with each program’s required disclosure language.
  'affiliate-disclosure': {
    intro: `Some links in ${APP} are affiliate links. This page explains what that means and, more importantly, why it never affects your results.`,
    blocks: [
      {
        heading: 'The firewall between your score and our links',
        paragraphs: [
          'Your Spend Efficiency Index and every Evidence Tier are calculated independently of any affiliate relationship. Products we link to may earn us a commission. This never affects your score, your evidence ratings, or whether a compound is listed under Stop, Adjust, or Keep. Our scoring system cannot see commission data by design. The Start section is different: it shows products only for compounds where we have a link to offer, and those links can earn us a commission. It leaves out any compound the report puts under Stop or marks as too high, and any with a safety note if you answered yes to the question about pregnancy, medication or conditions.',
        ],
      },
      {
        heading: 'How affiliate links are disclosed',
        paragraphs: [
          'Every individual affiliate link inside a Stack Report carries its own disclosure immediately next to it — for example, "This is a paid link that supports this report." — in the same size and style as the surrounding text. We do this per link, not once at the top of the page.',
          'Affiliate links appear only in the Start section and on general marketing pages, never inside a Stop, Adjust, or Keep finding, a “No added benefit found” entry, or an Evidence Tier explanation.',
        ],
      },
      {
        heading: 'Who we link to',
        paragraphs: [
          'We currently link to products from Renue by Science, NMNBio, Genuine Purity, partiQlar, and Wonderfeel, through affiliate networks. We choose which brands to list. Being listed does not mean a product is better than one we do not list.',
        ],
      },
      {
        heading: 'Links to our own articles',
        paragraphs: [
          'A report also links to our own educational articles on thrivetrilogy.com, such as dosing protocols and bioavailability guides. Nobody pays us for those links, but the articles themselves include affiliate links to products, and we can earn a commission if you buy through them. These articles may appear anywhere in a report, and the report says this beside them.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open: confirm whether a mailing address is required for any of the legal pages (DMCA and some privacy frameworks expect one). Contact addresses are settled per CLAIMS_COMPLIANCE section 5b item 5a — support@ for general contact, legal@ for privacy, Do Not Sell, and DMCA.
  contact: {
    intro: `We would like to hear from you — questions about a finding, a correction to the research, a privacy request, or anything else.`,
    blocks: [
      {
        heading: 'How to reach us',
        paragraphs: [
          'The fastest way to reach the Thrive Trilogy team is by email. For privacy or data requests (see our Privacy Policy and Do Not Sell or Share My Info page), please include enough detail for us to locate any information tied to your request.',
        ],
        bullets: [
        `General questions and product help: ${CONTACT_EMAIL}`,
        `Privacy and data requests, Do Not Sell or Share, DMCA and other legal notices: ${LEGAL_EMAIL}`,
        'Response time: we aim to reply within a few business days.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open: (1) confirm which affiliate partners actually set cookies on their own domains, and name them here once known; (2) if any analytics or advertising technology beyond Vercel Web Analytics is ever added, list its cookies and retention here before it goes live, per CLAIMS_COMPLIANCE §5b. Do not claim cookies we do not set.
  'cookie-policy': {
    intro: `This page explains how ${SITE} uses cookies and similar browser storage.`,
    blocks: [
      {
        heading: 'Browser storage we rely on',
        paragraphs: [
          'To keep your assessment progress as you move between steps, the app stores your in-progress answers in your browser’s sessionStorage. This is not a cookie and is cleared automatically when your browser session ends — it is not sent to advertisers.',
        ],
      },
      {
        heading: 'Cookies: what is set, and by whom',
        bullets: [
          'Essential: this app sets no cookies. The assessment flow keeps your answers in your browser session storage, which your browser clears when you close the tab.',
          'Analytics: Vercel Web Analytics is active on this app. It sets no cookies and writes nothing to your device — visitors are counted using a temporary identifier generated on our server, which resets each day.',
          'Affiliate/attribution: when you follow a paid link, the partner site may set cookies on their own domain so a referral can be credited. Those are set by them, under their policy, not by us.',
        ],
      },
      {
        heading: 'Managing cookies',
        paragraphs: [
          'You can control or delete cookies through your browser settings. Blocking some cookies may affect how parts of the site work. See also our Do Not Sell or Share My Info page for advertising-related choices.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  disclaimer: {
    intro: `Please read this disclaimer carefully before relying on any output from ${APP}.`,
    blocks: [
      {
        heading: 'Informational only — not medical advice',
        paragraphs: [
          'This report compares your stack against published research and is for informational purposes only. It is not medical advice, has not been evaluated by the FDA, and is not intended to diagnose, treat, cure, or prevent any disease. Consult a physician before making changes to your regimen, especially if you take medication or have a medical condition.',
        ],
      },
      {
        heading: 'What the score does and does not mean',
        paragraphs: [
          'The Spend Efficiency Index, Estimated Annual Waste range, and every finding are comparisons against published research parameters — not clinical recommendations. An Evidence Tier reflects the strength of the available human research for a compound, not a judgment about whether it is right for you. Weaker evidence caps the achievable score regardless of how well a compound is dosed.',
        ],
      },
      {
        heading: 'How AI is and is not involved',
        paragraphs: [
          'Our research database is built with AI assistance: study data is extracted from published sources by AI and then checked against the primary source by a credentialed reviewer (see How We Review Supplements). Your report itself is computed by deterministic scoring software against that database — it is not written by an AI language model. Your free-text stack entry is currently matched to known compounds by deterministic text-matching software that we run, not sent to an AI provider, and you confirm those matches before anything is scored. None of this is a substitute for professional medical advice.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open (agent name and email are confirmed per CLAIMS_COMPLIANCE section 5b item 5 — Ziad Meras, legal@thrivetrilogy.com): add the agent's mailing address (a physical address is generally required), and confirm registration with the U.S. Copyright Office DMCA agent directory. If registration goes ahead, the registered address must match what this page publishes.
  'dmca-policy': {
    intro: `Thrive Trilogy respects intellectual property rights and responds to valid notices of claimed infringement under the Digital Millennium Copyright Act (DMCA).`,
    blocks: [
      {
        heading: 'Filing a takedown notice',
        paragraphs: [
          'If you believe content on this site infringes your copyright, send a written notice to our designated agent that includes: your signature (physical or electronic); identification of the copyrighted work; identification of the material claimed to be infringing and its location on the site; your contact information; a statement of good-faith belief that the use is not authorized; and a statement, under penalty of perjury, that the information is accurate and you are authorized to act.',
        ],
      },
      {
        heading: 'Counter-notification',
        paragraphs: [
          'If your material was removed and you believe it was a mistake or misidentification, you may submit a counter-notification with the equivalent required elements.',
        ],
      },
      {
        heading: 'Designated agent',
        bullets: ['Name: Ziad Meras', `Email: ${LEGAL_EMAIL}`],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open: (1) whether a dedicated opt-out request form is needed, or whether the email channel above is sufficient; (2) per CLAIMS_COMPLIANCE §5b, any technology added later that sets a persistent identifier on the visitor device or discloses personal information for cross-context behavioral advertising must ship with a functional on-page opt-out and a GPC-honoring decision in the same change; (3) for Google Analytics specifically, if it is ever added, its advertising-features configuration (Google Signals / ads personalization on or off) would determine whether the posture on this page becomes "sharing".
  'do-not-sell': {
    intro: `This page describes your choices about the "sale" or "sharing" of your personal information under California’s CCPA/CPRA and similar state laws.`,
    blocks: [
      {
        heading: 'We do not sell or currently share your personal information',
        paragraphs: [
          'We do not sell your personal information for money. Vercel Web Analytics is active on this app; it sets no cookies, writes nothing to your device, and records only anonymous, aggregated data that cannot identify you. No personal information is disclosed for cross-context behavioral advertising, so no "sharing" under these laws is occurring. If we ever add a technology that changes this, we will update this page and ship a working opt-out control before it becomes active.',
        ],
      },
      {
        heading: 'How to opt out',
        paragraphs: [
          `You can register an opt-out preference at any time by emailing ${LEGAL_EMAIL} with the subject "Do Not Sell or Share"; we will honor it if and when any sharing-classified technology becomes active. We will not discriminate against you for exercising these rights.`,
        ],
      },
      {
        heading: 'The health-adjacent data you give us',
        paragraphs: [
          'The stack information and answers you enter is used to produce your report — not to build an advertising profile. The app never asks for the name of a medication or a diagnosis, so please do not type one into the supplement box.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  faq: {
    intro: `Common questions about how ${APP} works.`,
    blocks: [
      {
        heading: 'Is this medical advice?',
        paragraphs: [
          'No. It is an informational comparison of your stack against published research. It is not a diagnosis or a treatment plan, and it does not replace a conversation with a qualified clinician.',
        ],
      },
      {
        heading: 'How is the score calculated?',
        paragraphs: [
          'The Spend Efficiency Index combines how close your doses are to the ranges we compare with and the strength of the human evidence behind each compound. Weaker evidence caps the achievable score no matter how well something is dosed. The full method is on our methodology page.',
        ],
      },
      {
        heading: 'Do affiliate links change my results?',
        paragraphs: [
          'No. Your score and every Evidence Tier are calculated independently of any affiliate relationship. See our Affiliate Disclosure.',
        ],
      },
      {
        heading: 'What data do you collect, and do you keep my supplement list?',
        paragraphs: [
          'You enter the supplements you take, a goal, an approximate spend range, and one yes/no answer about pregnancy, medication or conditions (never which one). In-progress answers stay in your browser; once submitted, your intake is stored under a random, identity-free token, with no account or email attached. It cannot be opened after 48 hours, and is then deleted. You can ask us to email you a copy of your report, but you never have to. See our Privacy Policy for detail.',
        ],
      },
      {
        heading: 'What is an Evidence Tier?',
        paragraphs: [
          'A grade from A (strongest human evidence) to D (preliminary or non-human research) shown on every compound-level finding, derived from the underlying studies.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  'how-we-review': {
    intro: `Every studied range and Evidence Tier in a Stack Report traces back to published research that a credentialed human reviewed. Here is how evidence gets in and how it is graded.`,
    blocks: [
      {
        heading: 'The review pipeline',
        bullets: [
          'Sourcing: each study is entered into a source registry before anything is extracted from it.',
          'AI extraction: an AI model pulls dose ranges, bioavailability, and interaction data from the source text. At this stage it is never used in scoring.',
          'Human review gate: a credentialed reviewer checks each extracted record against the primary source, corrects errors, and marks it reviewed. Only reviewed records feed the score.',
          'Scoring parameters: once enough reviewed records exist for a compound, a studied range and Evidence Tier are generated and confirmed by the reviewer.',
        ],
      },
      {
        heading: 'Evidence Tiers',
        paragraphs: [
          'Tiers are derived mechanically from the studies behind a compound, so they are auditable rather than a matter of opinion. Tier A needs randomized human trials that were pooled together. A tier is usually taken off when the studies measured a marker or performance, such as blood pressure or strength, instead of a health outcome. A high tier means a result is well supported, even when the result is that something had no effect. Tier D means there are no controlled human trials, and no dose-adequacy verdict is made.',
        ],
      },
      {
        heading: 'Where to read more',
        paragraphs: [
          'Our methodology page covers the same pipeline in more depth, including how evidence bounds the Spend Efficiency Index and why the score is independent of affiliate relationships.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open on this page (retention, the intake processor, and the email facts above are recorded in CLAIMS_COMPLIANCE §5b; the analytics facts were corrected on 2026-08-05 after Vercel Web Analytics was installed): (1) whether lab results and outcome feedback (supported by the data schema, TECH_DOCS §1, but not collected in V1) will be collected later; (2) whether the MailerSend and MailerLite data-processing terms have been accepted in each account; (3) legal basis / disclosures required for your target regions (GDPR/UK if applicable); (4) if any further analytics or advertising technology is added, including Google Analytics, §5b requires this policy updated before it becomes active — and for Google Analytics its advertising-features configuration (Google Signals / ads personalization on or off) would need deciding, since that determines the "sharing" posture. Have a qualified privacy attorney review these pages.
  'privacy-policy': {
    intro: `This policy explains what ${APP} collects, how we use it, and your choices. It is written for this app specifically — the app collects different information than the thrivetrilogy.com blog, so this is not a copy of the blog’s policy.`,
    blocks: [
      {
        heading: 'Who is responsible',
        paragraphs: [
          `Thrive Trilogy is run by Ziad Meras, who decides how the information described here is used. For anything about your privacy, write to ${LEGAL_EMAIL}.`,
        ],
      },
      {
        heading: 'Information you provide',
        bullets: [
          'A free-text description of the supplements and compounds you currently take — which may include product names, brands, doses, and prices.',
          'The optimization goal you select.',
          'An approximate monthly supplement spend, given as a range.',
          'A single yes / no / prefer-not-to-say answer about whether you are pregnant or breastfeeding, take a medication, or have a condition that could affect supplement safety. It is one question for all of these, and we do not ask which one applies. We do not ask for the name of any medication or any diagnosis. Please do not type one into the supplement box.',
        ],
      },
      {
        heading: 'How your information is processed',
        paragraphs: [
          'Your free-text entry is matched to compounds in our reviewed database by deterministic text-matching software that we run. As of the last-reviewed date below, no artificial-intelligence or large-language-model provider is used for this step. Your entry is handled by the hosting companies listed below and is not sent to anyone else. If we later add an AI-based extraction step, we will update this policy before it takes effect. You confirm the matches before anything is scored.',
          'Your entries are compared against research parameters to generate your report; they are not used to build an advertising profile.',
        ],
      },
      {
        heading: 'Where your information is stored, and for how long',
        paragraphs: [
          'While you complete the assessment, your in-progress answers are stored in your browser’s sessionStorage and are cleared when your browser session ends. We intentionally avoid persistent local storage for health-adjacent detail.',
          'When you submit the assessment, your intake (your stack items and profile answers) is saved under a random, identity-free token so you can open your Preview and report. No account, name, or email address is attached to it. After 48 hours nobody can open it, and our server deletes it the next time it runs. Our database provider may keep backup copies for a short time after that. Your report is recomputed from the stored intake rather than stored itself.',
        ],
      },
      {
        heading: 'Email',
        paragraphs: [
          'You never have to give an email address to see your report. Where the report page offers to email you a copy, and you ask for one, we use the address you type to send that email. We do not save it on our servers or link it to your stored assessment.',
          'The email contains your findings, including the supplements you entered. If you answered yes to the question about pregnancy, medication or conditions, it also contains the note about that. Our email delivery provider, MailerSend, receives your address and the email in order to deliver it, and keeps delivery records under its own terms. We do not track whether you open the email or click its link.',
          'If you also tick the box for updates, we add your address to our mailing list, which is run by MailerLite. We send MailerLite your address only, never anything about your supplements or your answers. You are added only after you confirm from the email MailerLite sends you. The box is never ticked for you, and every update includes an unsubscribe link.',
          'To prevent misuse, our server counts requests from each internet (IP) address: all requests per minute, and report emails per day. Those counts are held in memory only and cleared within a day. They are not saved, and they are not linked to your report.',
        ],
      },
      {
        heading: 'Companies that help us run the app',
        paragraphs: [
          'These companies handle information for us so the app can work. They may do so in the United States and other countries.',
        ],
        bullets: [
          'Vercel hosts the website and provides the anonymous visitor count.',
          'Render runs the server that reads your entries and calculates your report. Cloudflare, which sits in front of it, screens requests for automated traffic.',
          'Neon runs the database that stores your assessment until it is deleted.',
          'MailerSend delivers the copy of your report, if you ask for one.',
          'MailerLite runs our mailing list, if you join it.',
        ],
      },
      {
        heading: 'Analytics and sharing',
        paragraphs: [
          'Vercel Web Analytics is active on this app. It sets no cookies and writes nothing to your device. Visitors are counted using a temporary identifier generated on our server from the incoming request; it resets each day, so you cannot be recognized across days or across other websites. The data recorded is anonymous and aggregated — it is not tied to you, your name, or your IP address, and it cannot be used to reconstruct your browsing session. It is the only analytics tool on this app. If we add another, we will update this policy, our Cookie Policy, and our Do Not Sell or Share My Info page before it becomes active.',
          'We do not sell your personal information. See also our Cookie Policy.',
        ],
      },
      {
        heading: 'Your choices and rights',
        paragraphs: [
          `Depending on where you live, you may have rights to access, correct, or delete your personal information, and to opt out of certain sharing. To use these rights, email ${LEGAL_EMAIL}. Your assessment has no name or email attached, so please include the link to your report: without it, we cannot tell which one is yours. This service is not directed to children.`,
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // OPEN ITEM (internal — never rendered):
  // Founder review — still open (governing law is confirmed as Delaware per CLAIMS_COMPLIANCE §5b): set the dispute-resolution terms (courts vs. arbitration, venue), any account/subscription terms if a paywall returns, and have an attorney confirm the liability and warranty language.
  terms: {
    intro: `These Terms govern your use of ${APP}. By using the app you agree to them. This tool is an informational comparison/audit tool, not a content-only site and not a medical service.`,
    blocks: [
      {
        heading: 'Nature of the service',
        paragraphs: [
          'The app compares the supplements you enter against published research and produces an informational report. It does not provide medical advice, diagnosis, or treatment, and does not establish a clinician–patient relationship. Always consult a qualified professional before changing your regimen.',
        ],
      },
      {
        heading: 'No warranty; limitation of liability',
        paragraphs: [
          'The app and its output are provided "as is," without warranties of any kind. Research summaries and estimates may be incomplete or become outdated. To the fullest extent permitted by law, Thrive Trilogy is not liable for decisions you make based on the report.',
        ],
      },
      {
        heading: 'Affiliate relationships',
        paragraphs: [
          'Some links are affiliate links that may earn us a commission, disclosed per link. As described in our Affiliate Disclosure, these relationships never influence your score or evidence ratings.',
        ],
      },
      {
        heading: 'Acceptable use and intellectual property',
        paragraphs: [
          'You agree not to misuse the app or attempt to disrupt it. The site content, methodology, and branding are the property of Thrive Trilogy and may not be reproduced without permission.',
        ],
      },
      {
        heading: 'Governing law',
        paragraphs: [
          'These Terms are governed by the laws of the State of Delaware, United States, without regard to its conflict-of-laws principles.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  reviews: {
    intro: `How Thrive Trilogy approaches product and brand reviews, and how that connects to your Stack Report.`,
    blocks: [
      {
        heading: 'What this page covers',
        paragraphs: [
          'This page hosts our reviews of specific supplements, compounds, and brands only. We do not publish customer testimonials about the app or its service.',
        ],
      },
      {
        heading: 'Reviews are evidence-first',
        paragraphs: [
          'Our reviews of specific supplements and brands are grounded in the same human-reviewed research and Evidence Tiers used throughout the Stack Optimizer. Where a review recommends a purchasable product, it is treated as an affiliate placement and carries the same per-link disclosure as any other paid link.',
        ],
      },
      {
        heading: 'Independence',
        paragraphs: [
          'A brand cannot pay to change its position or to influence your Spend Efficiency Index. Commissions never affect the score or the evidence ratings — the same firewall described in our Affiliate Disclosure applies here.',
        ],
      },
    ],
  },
};
