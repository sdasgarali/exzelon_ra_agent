/** @type {import('next').NextConfig} */

// Security headers applied to every rendered page. The HTML app shell previously
// had no Content-Security-Policy — only the API did (QA finding RA-QA-005).
// NOTE: 'unsafe-inline'/'unsafe-eval' are still required by the current Next.js
// build; tightening script-src to a nonce-based policy is a follow-up.

// In production the web app and the API are one origin behind nginx, so
// "connect-src 'self' https:" covers every XHR. Locally they are two origins over
// plain http (:3000 -> :8000), which that policy blocks. Widen connect-src to the
// dev API origin only when NODE_ENV is not production — the shipped policy is
// byte-for-byte unchanged.
// The dev API origin follows NEXT_PUBLIC_API_URL, so running the API on another
// port (e.g. when :8000 is taken) doesn't silently block every request.
const isDev = process.env.NODE_ENV !== 'production'
const devApiOrigins = (() => {
  const origins = new Set(['http://localhost:8000', 'http://127.0.0.1:8000'])
  try {
    const { origin } = new URL(process.env.NEXT_PUBLIC_API_URL || '')
    origins.add(origin)
  } catch {
    // Unset or malformed URL: keep the :8000 defaults.
  }
  return [...origins].join(' ')
})()
const devConnectSrc = isDev
  ? ` ${devApiOrigins} ws://localhost:3000 ws://127.0.0.1:3000`
  : ''

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      `connect-src 'self' https:${devConnectSrc}`,
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
]

// Local prod-parity only. In production nginx sends /api/ to the API, so the page
// and the API share one origin. To get the same thing on a local `next start`
// (same CSP, same-origin analytics, Lighthouse BP comparable to prod), build with
//   API_PROXY_ORIGIN=http://127.0.0.1:8020 NEXT_PUBLIC_API_URL=http://localhost:3100/api/v1 npm run build
// Rewrites are fixed at build time; the deploy never sets API_PROXY_ORIGIN, so
// production gets no rewrite and its behaviour is unchanged.
// Limit (verified 2026-12-05): Next's proxy sends the API's own Host header, so a
// FastAPI trailing-slash redirect (e.g. GET /api/v1/lob -> 307) points at the API
// origin and the prod CSP blocks it. Fine for the marketing pages / Lighthouse; for
// logged-in app or e2e runs use an nginx-like proxy that keeps Host instead.
const apiProxyOrigin = process.env.API_PROXY_ORIGIN

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // AVIF first, WebP fallback — for any next/image use. Caveat (verified
  // 2026-12-05): with output 'standalone' Next 14 will not optimise without `sharp`
  // (not a dependency here) and serves originals, so the landing screenshots ship
  // pre-sized AVIF/WebP through <picture> instead (components/marketing/ZoomableShot).
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async rewrites() {
    if (!apiProxyOrigin) return []
    return [{ source: '/api/v1/:path*', destination: `${apiProxyOrigin}/api/v1/:path*` }]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },
}

module.exports = nextConfig
