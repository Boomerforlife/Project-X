import type { MetadataRoute } from "next";
import { BLOCKED_CRAWLERS } from "@/lib/blocked-crawlers";
import { absoluteUrl } from "@/lib/site";

/**
 * Crawling is allowed everywhere so crawlers can SEE `noindex` directives
 * (CLAUDE.md §5). Private routes are kept out of the index via noindex meta
 * and protected server-side — not via robots.txt, which would hide the noindex.
 *
 * Exception: AI-training and scraper crawlers are refused site-wide
 * (src/lib/blocked-crawlers.ts; the proxy also answers them 403).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: [...BLOCKED_CRAWLERS], disallow: "/" },
      { userAgent: "*", allow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
