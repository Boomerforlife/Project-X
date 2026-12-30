import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Me } from "@projectx/contracts";

const h = vi.hoisted(() => ({ token: "t1" as string | null, me: vi.fn() }));
vi.mock("@/lib/api/student", () => ({ me: h.me }));
vi.mock("@/components/ui/Toast", () => ({ toast: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ authSignOut: vi.fn(), getAccessToken: vi.fn(async () => h.token), onAuthChange: vi.fn() }));

import { registry } from "./registry";
import { getDemoState, retryLoad } from "./store";

const settle = () => new Promise((r) => setTimeout(r, 20));
/** Not onboarded, so the load stops after the profile. */
const profile = (id: string): Me => ({
  id,
  email: null,
  display_name: "S",
  timezone: "Asia/Kolkata",
  target_exam: null,
  target_year: null,
  daily_goal_attempts: 10,
  class_level: null,
  onboarding_completed: false,
  roles: [],
  exam_preferences: [],
  created_at: "2026-12-01T00:00:00.000Z",
});

describe("loading the account", () => {
  beforeEach(() => {
    h.token = "t1";
    h.me.mockReset();
    vi.spyOn(registry, "loadTaxonomy").mockResolvedValue(undefined as never);
  });

  it("loads once when an auth event arrives with the token already in use", async () => {
    h.me.mockResolvedValue(profile("u1"));
    retryLoad();
    retryLoad(); // Supabase announcing the restored session while the first load runs
    await settle();
    expect(getDemoState()?.user).toBeTruthy();
    expect(h.me).toHaveBeenCalledTimes(1);
  });

  it("loads again when the token changed while the load was running", async () => {
    h.me.mockResolvedValueOnce(profile("u1")).mockResolvedValue(profile("u2"));
    retryLoad();
    await Promise.resolve();
    h.token = "t2";
    retryLoad();
    await settle();
    expect(h.me).toHaveBeenCalledTimes(2);
  });

  it("loads again when the running load found no session", async () => {
    h.token = null;
    h.me.mockResolvedValue(profile("u1"));
    retryLoad();
    await Promise.resolve();
    h.token = "t1";
    retryLoad();
    await settle();
    expect(h.me).toHaveBeenCalledTimes(1);
    expect(getDemoState()?.user).toBeTruthy();
  });

  it("retries once when the running load failed", async () => {
    h.me.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(profile("u1"));
    retryLoad();
    retryLoad();
    await settle();
    expect(h.me).toHaveBeenCalledTimes(2);
    expect(getDemoState()?.user).toBeTruthy();
  });
});
