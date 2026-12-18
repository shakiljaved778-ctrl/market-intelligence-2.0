import type { NextConfig } from "next";

/**
 * Security headers (Phase 9 §3). CSP is sent in Report-Only mode first so it can
 * be tuned from real violation reports without breaking the app; everything else
 * is enforced. Production browser source maps are disabled (§4).
 */
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  // JSON-LD + Next's bootstrap use inline scripts; tighten with nonces when enforcing.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:", // Pexels/og:image references are remote
  "font-src 'self'",
  "connect-src 'self'",
  // Official videos play in YouTube's standard player, on click only.
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // Image optimisation (§8): modern formats + the only remote host we reference
  // (Pexels cover photos). Covers are mostly on-brand SVG, so this is future-proofing.
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
  // v3 SEO (seoV3): Next 15 streams page metadata into <body> for browsers
  // and only blocks on it for crawlers it recognises. Lighthouse and simpler
  // crawlers then miss the description. With seoV3 on, every user agent gets
  // the metadata in <head>, at the cost of waiting for it before the first byte.
  ...(process.env.NEXT_PUBLIC_FLAG_SEO_V3 === "1" ? { htmlLimitedBots: /.*/ } : {}),
  experimental: {
    optimizePackageImports: ["lucide-react"],
    viewTransition: true,
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // v3 Phase 7B (distV3): serve the IndexNow key file at the site root when a
  // key is configured (letters, digits and dashes only, per the protocol).
  async rewrites() {
    const key = process.env.INDEXNOW_KEY?.trim();
    if (!key || !/^[A-Za-z0-9-]{8,128}$/.test(key)) return [];
    return [{ source: `/${key}.txt`, destination: "/api/indexnow-key" }];
  },
};

export default nextConfig;
