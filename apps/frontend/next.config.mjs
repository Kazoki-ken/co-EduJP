/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            // The parts of a CSP that cannot break the app: no plugins, no
            // <base> hijacking, no framing by other sites, forms post only
            // here (or to Google sign-in). Scripts are not restricted yet —
            // Next's inline scripts would need nonces first.
            key: 'Content-Security-Policy',
            value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        // API_PROXY_TARGET lets a second checkout run its own API next to the main one.
        destination: `${process.env.API_PROXY_TARGET ?? 'http://localhost:4000'}/api/:path*`,
      },
    ];
  },
  eslint: {
    // Still ignored: the codebase has ~100 `react/no-unescaped-entities`
    // errors (Uzbek apostrophes in JSX text) plus unused imports. They are
    // cosmetic, so they belong in a dedicated cleanup pass rather than
    // blocking deploys. Run `pnpm --filter frontend lint` to see them.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Type errors block the build again — the app type-checks clean today, and
    // silently shipping type errors is how broken code reaches production.
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
