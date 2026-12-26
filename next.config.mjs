import { readFileSync } from "node:fs";

const isProd = process.env.NODE_ENV === "production";

/** Retired /road-signs/<slug> → its anchor on a family page. See redirects() below. */
const SIGN_REDIRECTS = JSON.parse(
  readFileSync(new URL("./src/lib/content/sign-redirects.json", import.meta.url), "utf8"),
);
/**
 * Guides that were too thin to stand alone, merged into a stronger one in
 * December 2026. Their old addresses go to where that material lives now.
 */
const MERGED_GUIDES = {
  "k53-mock-test": "/guides/k53-pass-mark-and-test-format#mock-test",
  "failed-learners-test": "/guides/how-the-k53-learners-test-works#if-you-dont-pass",
  "book-your-learners-licence": "/guides/how-the-k53-learners-test-works",
};
// Ads (AdSense) are optional. The policy below only opens up for Google's ad
// hosts when a publisher id is configured, so a deployment without ads keeps
// the tight allow-list. Mirrors the check in src/lib/ads.ts.
const adsOn = /^ca-pub-\d{10,20}$/.test(process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "");
const AD_HOSTS = adsOn
  ? " https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google"
  : "";

/**
 * Content Security Policy.
 * - script-src keeps 'unsafe-inline' because Next.js injects inline runtime
 *   scripts without a nonce pipeline; external script injection is still
 *   blocked, which is the main XSS escalation path.
 * - Dev additionally needs 'unsafe-eval' (react-refresh) and ws: (HMR).
 * - connect-src allows Supabase (auth/data) alongside same-origin API calls.
 * - PostHog is allowed in script-src as well as connect-src. The npm bundle
 *   handles capture on its own, but it lazy-loads two further scripts from
 *   the assets host — remote config and surveys, plus the session recorder —
 *   and with only 'self' here those were blocked on every production page
 *   load. Core events still arrived (they go over connect-src), so the
 *   breakage was silent: session replay simply never recorded. `*.posthog.com`
 *   matches nested subdomains, which is what `eu-assets.i.posthog.com` needs.
 * - With ads on, Google's ad hosts join script/connect/frame-src, and img-src
 *   widens to any https host: ad creatives are served from advertisers' own
 *   CDNs, which cannot be enumerated. Free-plan pages only request them, but a
 *   header is per-deployment, not per-user.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://*.posthog.com https://challenges.cloudflare.com${AD_HOSTS}${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // Every image the app renders is a local /signs/* asset (439 of them) or an
  // inline data:/blob: preview from the scanner's file input. No remote hosts.
  `img-src 'self' data: blob:${adsOn ? " https:" : ""}`,
  "font-src 'self' data:",
  // PostHog ingestion hosts (us/eu); harmless when analytics is unconfigured.
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.i.posthog.com https://*.posthog.com${AD_HOSTS}${isProd ? "" : " ws:"}`,
  `frame-src https://challenges.cloudflare.com${AD_HOSTS}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // microphone=(self): the flashcard voice-answer feature uses the Web Speech
  // API, which Chromium gates on the microphone policy. Camera stays blocked —
  // the sign scanner uses a file input (native camera app), not getUserMedia.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework version ("X-Powered-By: Next.js <x.y.z>"),
  // which only helps fingerprint a known CVE against the deployed release.
  poweredByHeader: false,
  // No remotePatterns on purpose. Nothing in the app loads a remote image —
  // the sign catalogue is 439 local /signs/* files — so allowing any remote
  // host only left the image optimiser fetching and decoding attacker-chosen
  // URLs for no product reason. That fetch path is the way Next's bundled
  // sharp/libvips CVEs (GHSA-f88m-g3jw-g9cj) would be reached, and it is an
  // SSRF-adjacent primitive in its own right. An empty allow-list closes it.
  // (dangerouslyAllowSVG stays unset, so SVG optimisation is off too.)
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  // The starting check was retired: onboarding asks what the learner finds
  // hard and starts them studying. Old links and emails to it land on practice.
  // A config redirect rather than a page that calls redirect(), which builds
  // as an empty error shell with no lang attribute and fails the a11y check.
  async redirects() {
    return [
      { source: "/diagnostic", destination: "/study/questions", permanent: false },
      { source: "/diagnostic/:path*", destination: "/study/questions", permanent: false },
      // Each verified sign had its own page until they were merged into one
      // page per family (src/lib/content/sign-category-pages.ts). Every old
      // URL goes permanently to the anchor that shows the sign now, so links
      // to it keep working. The map is generated: node scripts/sign-redirects.mjs.
      ...Object.entries(SIGN_REDIRECTS).map(([slug, destination]) => ({
        source: `/road-signs/${slug}`,
        destination,
        permanent: true,
      })),
      ...Object.entries(MERGED_GUIDES).map(([slug, destination]) => ({
        source: `/guides/${slug}`,
        destination,
        permanent: true,
      })),
    ];
  },
};

export default nextConfig;
