import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { LEGAL_PAGES, REVIEWER } from '@/lib/constants';
import { LEGAL_CONTENT, type LegalBlock } from '@/lib/legal-content';

// The 12 legal/utility routes required by CLAIMS_COMPLIANCE §5a. Copy is adapted (not
// copied verbatim) from the root site for what THIS app collects — see lib/legal-content.ts.
// SSG, backend-independent (TECH_DOCS §7). dynamicParams=false → only these 12 slugs render.
export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return LEGAL_PAGES.map((p) => ({ slug: p.slug }));
}

function pageFor(slug: string) {
  return LEGAL_PAGES.find((p) => p.slug === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = pageFor(slug);
  return { title: page?.title ?? 'Not found', alternates: { canonical: `/${slug}` } };
}

function Block({ block }: { block: LegalBlock }) {
  return (
    <div className="mt-8">
      {block.heading && <h2 className="text-lg font-700 text-headline">{block.heading}</h2>}
      {block.paragraphs?.map((p, i) => (
        <p key={i} className="mt-3 text-body">
          {p}
        </p>
      ))}
      {block.bullets && (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body">
          {block.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = pageFor(slug);
  if (!page) notFound();
  const doc = LEGAL_CONTENT[slug];

  return (
    <main className="mx-auto max-w-prose px-4 py-16">
      <p className="text-sm font-600 text-muted">
        <Link href="/" className="text-accent underline underline-offset-4">
          Home
        </Link>{' '}
        / {page.title}
      </p>
      <h1 className="mt-4 text-2xl font-700 text-headline">{page.title}</h1>

      {doc ? (
        <>
          <p className="mt-8 text-lg text-body">{doc.intro}</p>
          {doc.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </>
      ) : (
        <p className="mt-8 text-body">
          Content for this page is being adapted from thrivetrilogy.com.
        </p>
      )}

      <p className="mt-10 border-t border-border pt-4 text-xs text-muted">
        {/* legalLastReviewed, NOT lastReviewed — these pages date their operational facts
            (analytics, cookies, retention), not the evidence review. See constants.ts. */}
        Last reviewed {REVIEWER.legalLastReviewed} by {REVIEWER.name}, {REVIEWER.credential}.
        Questions?
        See our{' '}
        <Link href="/contact" className="text-accent underline underline-offset-4">
          Contact
        </Link>{' '}
        page.
      </p>
    </main>
  );
}
