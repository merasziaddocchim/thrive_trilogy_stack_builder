// The emailed copy of a Stack Report: same findings, same approved sentences, as text and HTML.
//
// What it leaves out, and why:
//   - Products, bundles and article links. They earn commission, and adding them would turn a
//     message the person asked for into an advertisement (CAN-SPAM looks at the primary purpose),
//     with a postal address and opt-out rules attached.
//   - Anything the user typed. Every name comes from our registry, so the endpoint cannot be used
//     to send a stranger words of the sender's choosing.
import type { ReportResponse } from './report-builder.js';
import {
  REPORT_DISCLAIMER,
  SAFETY_FLAG_COPY,
  SECTION_COPY,
  WASTE_NOT_ESTIMATED_COPY,
} from '../../compliance/report-copy.js';

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

/** One finding, already reduced to the lines both formats print. */
interface Row {
  title: string;
  lines: string[];
  small: string[];
}
type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'big'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'note'; heading: string; body: string }
  | { kind: 'link'; label: string; href: string }
  | { kind: 'rows'; rows: Row[] };

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

type Finding = ReportResponse['stop'][number] | ReportResponse['adjust'][number] | ReportResponse['keep'][number];

function row(f: Finding, sentence: string, cost: string | null): Row {
  return {
    title: f.compound,
    lines: [sentence, ...(f.study_context_note ? [f.study_context_note] : []), ...(cost ? [cost] : [])],
    // CLAIMS §9: the tier is never shown without its rationale, date and reviewer. On the page
    // these sit behind a tap; an email has nothing to tap, so they are printed.
    // The outcome note comes first: its approved wording says the Evidence Tier is "below".
    small: [
      ...(f.outcome_mismatch_note ? [f.outcome_mismatch_note] : []),
      `Evidence Tier ${f.evidence_tier}. ${f.tier_rationale} Last reviewed ${f.last_reviewed} by ${f.reviewer_name}.`,
    ],
  };
}

function blocks(r: ReportResponse, reportUrl: string): Block[] {
  const out: Block[] = [
    { kind: 'p', text: 'Here is the copy you asked for.' },
    { kind: 'p', text: REPORT_DISCLAIMER },
  ];
  if (r.clinician_note) out.push({ kind: 'note', ...r.clinician_note });
  if (r.safety_flag) out.push({ kind: 'note', ...SAFETY_FLAG_COPY });
  if (r.safety_notes) {
    out.push(
      { kind: 'heading', text: r.safety_notes.heading },
      { kind: 'p', text: r.safety_notes.intro },
      {
        kind: 'rows',
        rows: r.safety_notes.items.map((n) => ({ title: n.compound, lines: [n.text], small: n.source ? [`Source: ${n.source.label}`] : [] })),
      },
    );
  }

  out.push({ kind: 'heading', text: 'Spend Efficiency Index' });
  if (r.composite_score === null) {
    out.push({ kind: 'big', text: 'Not scored' });
    if (r.not_scored_note) out.push({ kind: 'p', text: r.not_scored_note });
  } else {
    out.push({ kind: 'big', text: `${Math.round(r.composite_score)}/100` });
    if (r.interpretation_note) out.push({ kind: 'p', text: r.interpretation_note });
    const w = r.total_estimated_annual_waste;
    out.push({ kind: 'heading', text: 'Estimated Annual Waste' });
    out.push(
      w
        ? { kind: 'big', text: `${money(w.low)}–${money(w.high)}` }
        : { kind: 'p', text: WASTE_NOT_ESTIMATED_COPY },
    );
    for (const note of [r.coverage_note, r.spend_share_note]) if (note) out.push({ kind: 'p', text: note });
  }

  if (r.dose_notice) out.push({ kind: 'heading', text: r.dose_notice.heading }, { kind: 'p', text: r.dose_notice.body });
  for (const o of r.pathway_overlaps) {
    out.push({ kind: 'heading', text: o.heading }, { kind: 'p', text: o.body });
  }

  const section = (name: keyof typeof SECTION_COPY, rows: Row[]) => {
    if (rows.length === 0) return;
    out.push({ kind: 'heading', text: name }, { kind: 'p', text: SECTION_COPY[name] }, { kind: 'rows', rows });
  };
  const monthly = (n: number | null, suffix: string) => (n === null ? null : `${money(n)}/${suffix}`);
  section('Stop', r.stop.map((f) => row(f, f.reason, monthly(f.est_monthly_waste, 'month in estimated waste'))));
  section('Adjust', r.adjust.map((f) => row(f, f.reason, monthly(f.monthly_cost, 'month'))));
  section('Keep', r.keep.map((f) => row(f, f.note, monthly(f.monthly_cost, 'month'))));

  if (r.no_effect.items.length > 0) {
    out.push(
      { kind: 'heading', text: r.no_effect.heading },
      { kind: 'p', text: r.no_effect.description },
      {
        kind: 'rows',
        rows: r.no_effect.items.map((n) => ({
          title: n.compound,
          lines: [n.finding, n.context, monthly(n.monthly_cost, 'month')].filter((x): x is string => !!x),
          small: [`Evidence Tier ${n.evidence_tier}. ${n.tier_rationale} Last reviewed ${n.last_reviewed} by ${n.reviewer_name}.`],
        })),
      },
    );
  }

  const unreviewed = r.not_yet_reviewed;
  if (unreviewed.compounds.length > 0) {
    out.push(
      { kind: 'heading', text: unreviewed.heading },
      { kind: 'p', text: unreviewed.description },
      { kind: 'p', text: unreviewed.compounds.map((c) => c.compound).join(', ') },
    );
  }

  out.push(
    { kind: 'heading', text: 'The online version' },
    {
      kind: 'p',
      text: 'It also has product and reading links, which are left out of this email. It stops working 48 hours after the report was created.',
    },
    { kind: 'link', label: 'Open the online report', href: reportUrl },
    {
      kind: 'p',
      text: 'You received this because someone entered this address on app.thrivetrilogy.com and asked for a copy. We did not save the address with the report. Questions? Write to support@thrivetrilogy.com.',
    },
  );
  return out;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function toText(all: Block[]): string {
  return all
    .map((b) => {
      switch (b.kind) {
        case 'heading':
          return `\n${b.text.toUpperCase()}`;
        case 'note':
          return `${b.heading}\n${b.body}`;
        case 'link':
          return `${b.label}: ${b.href}`;
        case 'rows':
          return b.rows.map((r) => [`- ${r.title}`, ...r.lines, ...r.small].join('\n  ')).join('\n\n');
        default:
          return b.text;
      }
    })
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n\n');
}

function toHtml(all: Block[]): string {
  const p = (s: string, style: string) => `<p style="margin:0 0 12px;${style}">${esc(s)}</p>`;
  const body = all
    .map((b) => {
      switch (b.kind) {
        case 'heading':
          return `<h2 style="margin:28px 0 8px;font-size:18px;color:#151c2e">${esc(b.text)}</h2>`;
        case 'big':
          return p(b.text, 'font-size:30px;font-weight:700;color:#151c2e');
        case 'note':
          return `<div style="margin:0 0 16px;padding:14px 16px;border:1px solid #2563eb;border-radius:10px;background:#eff6ff">${p(b.heading, 'font-weight:700;color:#151c2e')}${p(b.body, 'margin:0')}</div>`;
        case 'link':
          return `<p style="margin:0 0 16px"><a href="${esc(b.href)}" style="color:#2563eb">${esc(b.label)}</a></p>`;
        case 'rows':
          return b.rows
            .map(
              (r) =>
                `<div style="margin:0 0 12px;padding:14px 16px;border:1px solid #dbe3ee;border-radius:10px">${p(r.title, 'font-weight:700;color:#151c2e')}${r.lines.map((l) => p(l, '')).join('')}${r.small.map((l) => p(l, 'font-size:13px;color:#5b6880')).join('')}</div>`,
            )
            .join('');
        default:
          return p(b.text, '');
      }
    })
    .join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Your Stack Report</title></head><body style="margin:0;background:#f6f8fb"><div style="max-width:600px;margin:0 auto;padding:24px 20px;background:#ffffff;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#3b475c"><h1 style="margin:0 0 16px;font-size:26px;color:#151c2e">Your Stack Report</h1>
${body}
</div></body></html>`;
}

export function renderReportEmail(report: ReportResponse, reportUrl: string): EmailContent {
  const all = blocks(report, reportUrl);
  return { subject: 'Your Stack Report', text: `YOUR STACK REPORT\n\n${toText(all)}\n`, html: toHtml(all) };
}
