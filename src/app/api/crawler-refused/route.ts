import type { NextRequest } from "next/server";

/**
 * 403 for prefetch data requests from page-only crawlers (src/lib/blocked-crawlers.ts, PAGE_ONLY_CRAWLERS), reached
 * only through the rewrite in next.config.ts. `no-store` keeps Firebase Hosting's CDN from caching it for anyone else.
 */
function refuse(request: NextRequest): Response {
  // Reading the request keeps this handler dynamic, so it is never prerendered.
  void request.headers.get("user-agent");
  return new Response("Prefetch data is not served to crawlers. Pages are; see /robots.txt.\n", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}

export const GET = refuse;
export const HEAD = refuse;
