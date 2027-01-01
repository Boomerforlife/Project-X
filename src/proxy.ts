import { NextResponse, type NextRequest } from "next/server";
import { isBlockedCrawler } from "@/lib/blocked-crawlers";
import { isPossiblePath } from "@/lib/known-path";
import { TRACING, isBlockedNetwork, traceFields } from "@/lib/scraper-guard";

/**
 * 1. AI-training and scraper crawlers (src/lib/blocked-crawlers.ts) get a plain 403 before any rendering, so a bot that
 *    ignores robots.txt costs no page render and no API or database reads. `no-store` keeps Firebase Hosting's CDN from
 *    caching the 403 for real visitors of the same URL. robots.txt is outside the matcher, so these bots can still read it.
 *    The same goes for networks listed in BLOCKED_NETWORKS (src/lib/scraper-guard.ts), which also explains SCRAPER_TRACE.
 * 2. A path no route can serve (src/lib/known-path.ts) is rewritten to one that matches no route at all, so Next answers
 *    with its static not-found page and a real 404 status instead of a streamed "200 Page not found".
 */
export function proxy(request: NextRequest) {
  if (TRACING) {
    const line = traceFields(request.nextUrl.pathname, request.headers);
    if (line) console.log(JSON.stringify(line));
  }
  if (isBlockedCrawler(request.headers.get("user-agent")) || isBlockedNetwork(request.headers)) {
    return new NextResponse("Crawling this site is not permitted. See /robots.txt.\n", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
    });
  }
  if (isPossiblePath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_no-such-page/_/_/_/_/", request.url));
}

export const config = {
  // Pages only: not Next's own files, route handlers, or files with an extension (robots.txt, sitemap.xml, icons).
  matcher: ["/((?!_next/|api/|.*\\.[A-Za-z0-9]+$).*)"],
};
