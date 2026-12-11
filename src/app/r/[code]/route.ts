import { NextResponse } from "next/server";
import { INVITE_COOKIE, INVITE_MAX_AGE_SEC, cleanInviteCode } from "@/lib/referrals/pending";

/**
 * Invite link: /r/CODE/. Remembers the code in a cookie and sends the visitor to sign up. Whether the code is real and
 * whether this visitor may use it is decided by the API when the signed-in app claims it, so nothing is looked up here.
 * Never indexed (a redirect with X-Robots-Tag), and a malformed code just goes to the landing page.
 *
 * The Location is relative on purpose: behind Cloud Run `req.url` is the container's own address (https://0.0.0.0:8080),
 * so an absolute URL built from it would send visitors nowhere. Browsers resolve a relative Location against the page
 * the visitor actually opened (tabbyprep.in, a revision tag URL or localhost).
 */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = cleanInviteCode((await ctx.params).code);
  const res = new NextResponse(null, {
    status: 307,
    headers: {
      Location: code ? "/signup/?invited=1" : "/",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    },
  });
  if (code) {
    res.cookies.set(INVITE_COOKIE, code, {
      maxAge: INVITE_MAX_AGE_SEC,
      path: "/",
      sameSite: "lax",
      secure: new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https",
      httpOnly: false, // the app reads it to claim the invite after sign-up
    });
  }
  return res;
}
