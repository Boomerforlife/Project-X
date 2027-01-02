import type { NextConfig } from "next";
import renamedQuestionSlugs from "./src/lib/renamed-question-slugs.json";
import { pageOnlyCrawlerRewrites } from "./src/lib/blocked-crawlers";
import { oldTestRedirects } from "./src/lib/old-test-redirects";

/** Origin ("https://host[:port]") of a URL-ish env value, or null when unset/invalid. */
function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Content Security Policy (report-only for scripts; Google ad origins: docs/MONETIZATION_HANDOVER.md).
 *
 * Why script-src is Report-Only: Next injects inline bootstrap scripts whose hashes change every build, plus our theme
 * script and JSON-LD. Enforcing `script-src 'self'` needs a per-request nonce, which needs dynamic rendering (a proxy or
 * middleware setting the nonce). That would defeat cacheComponents/PPR static shells on Cloud Run.
 * So the strict script policy ships as Content-Security-Policy-Report-Only (it logs
 * violations in the browser console without blocking anything), while the directives that do not depend on scripts are
 * ENFORCED in a separate header. Promote script-src to enforcement only after a nonce/hash strategy is tested on staging.
 * Only emitted for production builds (`next dev` needs eval and websockets for HMR).
 */
function buildCspHeaders(): { key: string; value: string }[] {
  if (process.env.NODE_ENV !== "production") return [];

  // NEXT_PUBLIC_* are inlined at build time, so these origins are fixed per build (one build per environment).
  const connect = new Set<string>(["'self'"]);
  const apiOrigin = originOf(process.env.NEXT_PUBLIC_API_BASE_URL);
  const supabaseOrigin = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (apiOrigin) connect.add(apiOrigin);
  if (supabaseOrigin) connect.add(supabaseOrigin);
  // Razorpay Checkout (pricing, /billing/*, /pay/*): script + iframe + its telemetry endpoint.
  const razorpay = ["https://checkout.razorpay.com", "https://api.razorpay.com", "https://lumberjack.razorpay.com"];
  for (const o of razorpay) connect.add(o);
  // Google AdSense (display) and Google Publisher Tag (rewarded, Ad Manager). Only loaded for free users on allowed pages.
  const google = ["https://*.googlesyndication.com", "https://*.doubleclick.net", "https://*.google.com", "https://*.adtrafficquality.google", "https://*.googletagservices.com"];
  for (const o of google) connect.add(o);

  const enforced = ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"].join("; ");

  const reportOnly = [
    "default-src 'self'",
    `script-src 'self' https://checkout.razorpay.com ${google.join(" ")}`, // no 'unsafe-inline': inline scripts will be reported (expected until nonce/hash is in place)
    "style-src 'self' 'unsafe-inline'", // React style attributes + KaTeX
    // Question/solution images are served from the public-assets custom domain (origin not known to the web build).
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:", // next/font and KaTeX fonts are self-hosted
    `connect-src ${[...connect].join(" ")}`,
    `frame-src https://api.razorpay.com https://checkout.razorpay.com ${google.join(" ")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; ");

  return [
    { key: "Content-Security-Policy", value: enforced },
    { key: "Content-Security-Policy-Report-Only", value: reportOnly },
  ];
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Crawlers that read raw HTML get a blocking render: metadata in <head> and the page content in place, never the
  // streamed loading shell a cold (uncached) PPR page sends first. Setting this replaces Next's default list, so the
  // first line is Next 16.4's default (next/dist/shared/lib/router/utils/html-bots.js) and the second adds AI crawlers
  // (search and answer engines that quote pages without running JavaScript). Googlebot and GoogleOther are added too:
  // Google can run JS, but it judged most cold-rendered pages "crawled, not indexed" (2026-11-24 on), and AdSense's site
  // review needs the real page, so Google's crawlers get the complete HTML on the first request as well.
  htmlLimitedBots: new RegExp(
    [
      "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
      "Googlebot|GoogleOther",
      "GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|PerplexityBot|Perplexity-User|CCBot|Amazonbot|meta-externalagent|meta-externalfetcher|Bytespider|cohere-ai|DuckAssistBot|MistralAI-User|YouBot|Diffbot|Timpibot|PetalBot",
    ].join("|"),
    "i",
  ),
  // Public URLs use trailing slashes (CLAUDE.md §5); the other form 308-redirects.
  trailingSlash: true,
  poweredByHeader: false,
  // Self-contained server for the Cloud Run container (Dockerfile.web).
  output: "standalone",
  transpilePackages: ["@projectx/contracts", "@projectx/plans"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // /reels/ was live briefly (2026-12-05) and then retired: send anyone with the old link home instead of a 404.
  async redirects() {
    return [
      { source: "/reels/", destination: "/", permanent: true },
      // Papers moved from /tests/ to /<track>/pyq/ (2026-11-28). Sent from here, not from a page: a cached page that only
      // redirects answered now and then with a broken address ("/jee/pyq/,/jee/pyq/"). /tests/limit/ is a real page.
      ...oldTestRedirects(),
      // NEET's paper has Botany and Zoology sections; the site groups both under Biology (/neet/biology/, chapter URLs
      // /neet/biology/<chapter>/), so the section names people search for lead there instead of a not-found page.
      { source: "/neet/:section(botany|zoology)/:rest*", destination: "/neet/biology/:rest*", permanent: true },
      // 292 JEE Main 2020 question slugs began with the scanned paper's header ("orientation-vertical-correct-marks-4-...")
      // and were renamed on 2026-12-05 (ledger: .claude/slugs/). The API also redirects them (slug_redirects), but only
      // after the page starts streaming (a meta refresh); these send a real 308 before any rendering.
      ...Object.entries(renamedQuestionSlugs as Record<string, string>).map(([from, to]) => ({
        source: `/jee/questions/${from}/`,
        destination: `/jee/questions/${to}/`,
        permanent: true,
      })),
    ];
  },
  // OAI-SearchBot may read every page but not Next's prefetch data (src/lib/blocked-crawlers.ts, PAGE_ONLY_CRAWLERS).
  async rewrites() {
    return { beforeFiles: pageOnlyCrawlerRewrites(), afterFiles: [], fallback: [] };
  },
  async headers() {
    const csp = buildCspHeaders();
    if (csp.length === 0) return [];
    return [
      {
        source: "/:path*",
        headers: [
          ...csp,
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // HTTPS only for a year. No includeSubDomains/preload until every subdomain (www) serves HTTPS.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          // Legacy clickjacking guard for browsers that ignore CSP frame-ancestors.
          { key: "X-Frame-Options", value: "DENY" },
          // The app needs none of these. `payment` stays open for Razorpay Checkout.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
