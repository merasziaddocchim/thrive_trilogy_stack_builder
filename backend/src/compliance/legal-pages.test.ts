// The legal pages against the code. They are prose in the frontend, so nothing else notices when the
// app changes and they do not (CLAIMS_COMPLIANCE §5a, §5b).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIER1_PRODUCTS, TIER2_ITEMS, TIER3_BUNDLES } from '../affiliate-engine/catalog.js';

const read = (path: string) => readFileSync(new URL(`../../../frontend/src/${path}`, import.meta.url), 'utf8');
/** What a visitor can read: the file without its comments. */
const legal = read('lib/legal-content.ts').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const faq = read('lib/faq.ts');

test('the Affiliate Disclosure names exactly the brands the app links to', () => {
  const linked = new Set([...Object.values(TIER1_PRODUCTS).flat(), ...TIER2_ITEMS, ...TIER3_BUNDLES].map((p) => p.brand));
  const sentence = legal.match(/We currently link to products from ([^.]+), through affiliate networks\./)?.[1];
  assert.ok(sentence, 'the sentence naming the brands is missing');
  const named = sentence.split(/, and |, /);
  assert.deepEqual([...named].sort(), [...linked].sort());
});

test('the pages do not claim what is not so', () => {
  for (const text of [legal, faq, read('app/methodology/page.tsx')]) {
    // Render, Neon and Vercel run the machines, and store the entry.
    assert.doesNotMatch(text, /our own (servers|infrastructure)|no third party receives/i);
    // Deletion happens at the next sweep, not at the 48th hour.
    assert.doesNotMatch(text, /automatically deleted/i);
    // Someone can type one into the supplement box.
    assert.doesNotMatch(text, /never receive the name|do NOT collect the name/i);
    // Prices and the waste estimate do not come from research.
    assert.doesNotMatch(text, /Every number in a/);
  }
});

test('every company that handles a visitor\'s information is named', () => {
  const policy = legal.slice(legal.indexOf("'privacy-policy'"));
  for (const name of ['Vercel', 'Render', 'Cloudflare', 'Neon', 'MailerSend', 'MailerLite']) assert.match(policy, new RegExp(name));
});

test('the server deletes expired reports by itself', () => {
  const server = readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
  assert.match(server, /^void sweepExpired\(pgSessionRepository\);$/m);
  assert.match(server, /setInterval\(\(\) => void sweepExpired\(pgSessionRepository\)/);
});
