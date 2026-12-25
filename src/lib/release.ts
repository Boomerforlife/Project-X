import type { DemoUser } from "@/lib/demo/types";

/**
 * The current "What's new" announcement. Change `id` (and the content in WhatsNew.tsx) for the next release: every
 * onboarded student whose account has not acknowledged that id sees it once.
 */
export const RELEASE = { id: "2026-12" } as const;

/**
 * Existing students only: onboarding stamps new accounts with the current release, so an onboarded account without it
 * was here before. `lastSeenRelease` is undefined on an API that cannot save the acknowledgement: then never show it.
 */
export function isReleaseDue(user: Pick<DemoUser, "onboarded" | "lastSeenRelease"> | null | undefined): boolean {
  return Boolean(user?.onboarded) && user!.lastSeenRelease !== undefined && user!.lastSeenRelease !== RELEASE.id;
}
