/**
 * Crawlers refused site-wide (owner decision 2026-12-10): AI-training and scraper bots that send no visitors back.
 *
 * Why: on 9–10 Dec 2026 meta-externalagent and Reflectionbot made about 72 % of all requests to the website. Each one
 * renders a page that is usually not cached yet, and the API reads the database for it, which pushed Supabase egress
 * past the Free plan's 5 GB and filled most of Firebase Hosting's free transfer.
 *
 * Both robots.txt (src/app/robots.ts) and the proxy (src/proxy.ts, a 403 before any rendering) use this list, so a bot that
 * ignores robots.txt still costs almost nothing.
 *
 * Deliberately NOT listed, so search, ads, link previews and AI answer engines keep working: Googlebot and every other
 * Google agent (AdSense's Mediapartners-Google, AdsBot), Bingbot, Applebot, DuckDuckBot, YandexBot, link-preview
 * fetchers (facebookexternalhit, WhatsApp, Twitterbot, LinkedInBot, Slackbot, Discordbot), user-triggered fetchers
 * (meta-externalfetcher, ChatGPT-User, Claude-User, Perplexity-User) and AI search indexers (OAI-SearchBot,
 * PerplexityBot, Claude-SearchBot).
 */
export const BLOCKED_CRAWLERS = [
  "meta-externalagent", // Meta AI training
  // Meta AI search indexer. Added 2026-12-14: it began on 12 Dec and made about 40,000 requests a day (1,700 an hour),
  // rendering pages and fetching every prefetch link with a fresh `_rsc` query, so the CDN never answers for it.
  "meta-webindexer",
  "Reflectionbot",
  "GPTBot", // OpenAI training (OAI-SearchBot and ChatGPT-User stay allowed)
  "ClaudeBot", // Anthropic training (Claude-SearchBot and Claude-User stay allowed)
  "anthropic-ai",
  "CCBot", // Common Crawl
  "Bytespider", // ByteDance
  "Amazonbot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "Timpibot",
  "ImagesiftBot",
  "omgilibot",
] as const;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A token must not continue into a longer name ("GPTBot" must not match a hypothetical "GPTBotSearch").
const BLOCKED_RE = new RegExp(`(?:^|[^A-Za-z0-9-])(?:${BLOCKED_CRAWLERS.map(escape).join("|")})(?![A-Za-z0-9-])`, "i");

/** True when the User-Agent belongs to a refused crawler. Missing or empty User-Agents are not blocked. */
export function isBlockedCrawler(userAgent: string | null | undefined): boolean {
  return !!userAgent && BLOCKED_RE.test(userAgent);
}
