import { describe, expect, it, vi } from "vitest";

const track = vi.fn();
const me = vi.fn();
vi.mock("@/lib/analytics", () => ({ track: (...a: unknown[]) => track(...a) }));
vi.mock("@/lib/channel", () => ({ visitChannel: () => "search_google" }));
const { never } = vi.hoisted(() => ({ never: () => new Promise<never>(() => {}) }));
vi.mock("@/lib/api/student", () => ({
  me: () => me(), patchMe: vi.fn(), putExamPreferences: vi.fn(),
  progress: never, streak: never, activity: never, listBookmarks: () => never().then(), listMistakes: () => never().then(), listSessions: () => never().then(),
}));
vi.mock("@/lib/api/adapters/student", async (actual) => ({
  ...(await actual<object>()),
  toDemoUser: (m: { onboarded: boolean }) => ({ name: "A", exam: "jee-main", onboarded: m.onboarded }),
}));
vi.mock("@/components/ui/Toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ authSignOut: vi.fn(), getAccessToken: async () => "t", onAuthChange: vi.fn() }));

import { registry } from "./registry";
import { completeOnboarding, getDemoState, retryLoad } from "./store";

describe("signup_source", () => {
  it("is counted once, when a new account first completes onboarding", async () => {
    vi.spyOn(registry, "loadTaxonomy").mockResolvedValue(undefined as never);
    me.mockResolvedValue({ id: "u1", onboarded: false });
    retryLoad();
    await vi.waitFor(() => expect(getDemoState().user).not.toBeNull());

    await completeOnboarding({});
    await completeOnboarding({}); // revisiting: already onboarded

    // `signup_completed` says which prompt led here ("direct": none), `signup_source` which site the visit came from.
    expect(track.mock.calls).toEqual([
      ["signup_completed", { context: "direct" }],
      ["signup_source", { context: "search_google" }],
    ]);
  });
});
