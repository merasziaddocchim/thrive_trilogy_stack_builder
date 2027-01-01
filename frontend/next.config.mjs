/** @type {import('next').NextConfig} */
// Generic config - no Vercel-specific lock-in required; deploys as a standard Next app.
//
// NOTE: the backend API URL is NOT mapped here on purpose. `NEXT_PUBLIC_*` env vars are
// inlined automatically by Next at build time wherever they're referenced in code, so an
// explicit `env` block is redundant AND a footgun — it previously mapped only
// NEXT_PUBLIC_API_BASE_URL, which would blank out the value if Vercel had set the var under
// the other documented name (NEXT_PUBLIC_API_URL). lib/api.ts now reads either name.
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Nobody may put the app inside their own page and trick people into clicking it.
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // A report's address is its only key. Other sites must never be sent the full address.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // The app uses none of these, so nothing running on the page can ask for them.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
