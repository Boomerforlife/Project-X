"use client";

import { useEffect, useRef } from "react";
import { claimReferral } from "@/lib/api/referrals";
import { clearInvite, readInvite } from "@/lib/referrals/pending";
import { useAuthStatus } from "@/lib/session/store";

/**
 * Claims the invite a new student arrived with (/r/CODE/ cookie) once they are signed in. Silent: the result shows up
 * as the friend banner on Home. A refusal that can never succeed (own code, account not new, already invited…) just
 * forgets the cookie; a network failure keeps it for the next page.
 */
export function InviteAutoClaim() {
  const { status } = useAuthStatus();
  const tried = useRef(false);
  useEffect(() => {
    if (status !== "ready" || tried.current) return;
    const code = readInvite();
    if (!code) return;
    tried.current = true;
    void claimReferral(code).then((r) => {
      if (r.ok || r.final) clearInvite();
      if (r.ok) window.dispatchEvent(new Event("tp:referral-claimed"));
    });
  }, [status]);
  return null;
}
