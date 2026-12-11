import { NextResponse } from "next/server";
import { INVITE_COOKIE, INVITE_MAX_AGE_SEC, cleanInviteCode } from "@/lib/referrals/pending";

/**
 * Invite link: /r/CODE/. Remembers the code in a cookie and sends the visitor to sign up. Whether the code is real and
 * whether this visitor may use it is decided by the API when the signed-in app claims it, so nothing is looked up here.
 * Never indexed (a redirect with X-Robots-Tag), and a malformed code just goes to the landing page.
 */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = cleanInviteCode((await ctx.params).code);
  const res = NextResponse.redirect(new URL(code ? "/signup/?invited=1" : "/", req.url), 307);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "private, no-store");
  if (code) {
    res.cookies.set(INVITE_COOKIE, code, {
      maxAge: INVITE_MAX_AGE_SEC,
      path: "/",
      sameSite: "lax",
      secure: new URL(req.url).protocol === "https:",
      httpOnly: false, // the app reads it to claim the invite after sign-up
    });
  }
  return res;
}
