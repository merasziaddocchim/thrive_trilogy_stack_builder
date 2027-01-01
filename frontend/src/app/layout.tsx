import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OrganizationSchema } from '@/components/seo/StructuredData';
import { Analytics } from '@vercel/analytics/next';

// Typography (BRAND_GUIDELINES §4): bold high-contrast editorial serif for display +
// a warm rounded sans (distinctly rounder than Inter) for body/UI. No external font request at
// runtime, keeps marketing pages fast (TECH §7).
//
// The files live in ./fonts, NOT next/font/google. That loader downloads them from Google on
// every build, and on 2027-01-01 a build failed because Google's answer was not in the form this
// Next.js version expects. These are the same files it was downloading (latin subset, variable
// weight), with their licences beside them. No italic: nothing on the site uses one.
const display = localFont({
  src: './fonts/fraunces-latin.woff2',
  weight: '400 900',
  variable: '--font-display',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

const sans = localFont({
  src: './fonts/nunito-latin.woff2',
  weight: '400 800',
  variable: '--font-sans',
  display: 'swap',
});

// Organization schema is site-wide per TECH_DOCS §7 (E-E-A-T). Person + Article schema
// for the founder/methodology live on the methodology page, not here.
export const metadata: Metadata = {
  title: {
    default: 'Thrive Trilogy — Stack Optimizer',
    template: '%s — Thrive Trilogy',
  },
  description:
    'Audit the supplements you already take against reviewed research. See what is redundant, underdosed, and wasting money — before anything is required.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://app.thrivetrilogy.com'),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="flex min-h-screen flex-col">
        <OrganizationSchema />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
