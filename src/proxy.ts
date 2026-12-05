import { NextResponse, type NextRequest } from "next/server";
import { isPossiblePath } from "@/lib/known-path";

/**
 * A path no route can serve (src/lib/known-path.ts) is rewritten to one that matches no route at all, so Next answers
 * with its static not-found page and a real 404 status instead of a streamed "200 Page not found".
 */
export function proxy(request: NextRequest) {
  if (isPossiblePath(request.nextUrl.pathname)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_no-such-page/_/_/_/_/", request.url));
}

export const config = {
  // Pages only: not Next's own files, route handlers, or files with an extension (robots.txt, sitemap.xml, icons).
  matcher: ["/((?!_next/|api/|.*\\.[A-Za-z0-9]+$).*)"],
};
