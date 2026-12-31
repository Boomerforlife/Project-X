import { describe, expect, it } from "vitest";
import { audienceOf, houseEligible, sideEligible, signinPathAllowed } from "./eligibility";
import { campaignsFor, fill, pickCampaign, CAMPAIGNS, type Context } from "./house";

const free = { authStatus: "ready", tier: "FREE" } as const;

describe("side promotions in a practice session", () => {
  const at = (studying: boolean, path = "/practice/session/", tier: "FREE" | "PLUS" = "FREE") =>
    sideEligible({ audience: tier === "PLUS" ? "plus" : "free", tier, path, studying });

  it("shows them in Learn mode only", () => {
    expect(at(true)).toBe(true);
    expect(at(true, "/practice/session/cuet/")).toBe(true);
    expect(at(false)).toBe(false);
  });

  it("never shows them to Plus, or during a paper", () => {
    expect(at(true, "/practice/session/", "PLUS")).toBe(false);
    for (const path of ["/cbt/", "/cbt/cuet/", "/tests/", "/results/"]) expect(at(true, path)).toBe(false);
  });
});

describe("audience", () => {
  it("is unknown while sign-in or the plan is still loading, so nothing shows", () => {
    expect(audienceOf({ authStatus: "loading", tier: null })).toBe("unknown");
    expect(audienceOf({ authStatus: "ready", tier: null })).toBe("unknown");
    expect(audienceOf({ authStatus: "error", tier: "FREE" })).toBe("unknown");
  });
  it("separates visitors, free students and Plus", () => {
    expect(audienceOf({ authStatus: "signedOut", tier: "FREE" })).toBe("anonymous");
    expect(audienceOf({ authStatus: "signedOut", tier: null })).toBe("anonymous");
    expect(audienceOf(free)).toBe("free");
    expect(audienceOf({ authStatus: "ready", tier: "PLUS" })).toBe("plus");
  });
  it("treats an expired pass as free, because the server says FREE", () => {
    expect(audienceOf(free)).toBe("free");
  });
});

describe("house promotion eligibility", () => {
  const base = { audience: "free", tier: "FREE", paymentsEnabled: true, placement: "content-bottom", path: "/jee/physics/" } as const;

  it("shows to visitors and free students", () => {
    expect(houseEligible(base)).toBe(true);
    expect(houseEligible({ ...base, audience: "anonymous" })).toBe(true);
  });
  it("never shows to Plus, or before the plan is known", () => {
    expect(houseEligible({ ...base, audience: "plus", tier: "PLUS" })).toBe(false);
    expect(houseEligible({ ...base, audience: "unknown", tier: null })).toBe(false);
    // A visitor whose entitlement request failed: still no promotion.
    expect(houseEligible({ ...base, audience: "anonymous", tier: null })).toBe(false);
  });
  it("is off while Plus is not on sale", () => {
    expect(houseEligible({ ...base, paymentsEnabled: false })).toBe(false);
  });
  it.each([
    ["content-bottom", "/pricing/"],
    ["question-bottom", "/cbt/"],
    ["results-bottom", "/results/"],
    ["content-bottom", "/login/"],
    ["content-bottom", "/account/"],
    ["content-bottom", "/"],
  ] as const)("never in %s on %s", (placement, path) => {
    expect(houseEligible({ ...base, placement, path })).toBe(false);
  });
});

describe("sign-in prompt pages", () => {
  it.each(["/", "/jee/", "/jee/physics/electrostatics/", "/jee/questions/x/", "/resources/", "/accelerated-learning/"])("allows %s", (p) => {
    expect(signinPathAllowed(p)).toBe(true);
  });
  it.each([
    "/cbt/", "/cbt/cuet/", "/practice/session/", "/practice/new/", "/tests/limit/", "/results/", "/login/", "/signup/",
    "/onboarding/", "/reset-password/", "/pricing/", "/pay/abc", "/billing/success/", "/account/", "/admin/", "/privacy/",
    "/terms/", "/refund-policy/", "/contact/", "/plan/", "/r/CODE/",
  ])("blocks %s", (p) => {
    expect(signinPathAllowed(p)).toBe(false);
  });
});

describe("side and bottom promotions", () => {
  const free = { audience: "free", tier: "FREE" } as const;
  it.each(["/", "/jee/", "/jee/physics/optics/", "/jee/questions/x/", "/practice/", "/dashboard/"])("runs on %s", (path) => {
    expect(sideEligible({ ...free, path })).toBe(true);
    expect(sideEligible({ audience: "anonymous", tier: "FREE", path })).toBe(true);
  });
  it.each(["/cbt/", "/practice/session/", "/practice/new/", "/results/", "/plan/", "/pricing/", "/login/", "/signup/", "/account/", "/admin/", "/privacy/", "/accelerated-learning/"])(
    "stays off %s",
    (path) => expect(sideEligible({ ...free, path })).toBe(false),
  );
  it("shows Plus and the undecided nothing", () => {
    expect(sideEligible({ audience: "plus", tier: "PLUS", path: "/jee/" })).toBe(false);
    expect(sideEligible({ audience: "unknown", tier: null, path: "/jee/" })).toBe(false);
  });
});

describe("campaign choice", () => {
  const base: Context = { path: "/resources/", slot: "inline", placement: "content-bottom", visitor: false, plus: true, papers: true };
  const ids = (o: Partial<Context>) => campaignsFor({ ...base, ...o }).map((c) => c.id);

  it("leads with the promotion that matches the page", () => {
    expect(ids({ path: "/jee/mock-tests/" })[0]).toBe("mock_tests");
    expect(ids({ path: "/study-plans/" })[0]).toBe("study_plan");
    expect(ids({ path: "/progress/", placement: "notebook-bottom" })[0]).toBe("diagnostic");
    expect(ids({ path: "/practice/", placement: "library-infeed" })[0]).toBe("library");
  });
  it("asks a visitor for an account on the left, in the page and below, and shows Plus on the right", () => {
    for (const slot of ["left", "inline", "dock"] as const) expect(ids({ visitor: true, slot })).toEqual(["save", "player_one", "burning"]);
    expect(ids({ visitor: true, slot: "right" })).not.toContain("save");
  });
  it("offers CUET students only what Plus adds to CUET", () => {
    for (const path of ["/cuet/", "/dashboard/cuet/", "/practice/session/cuet/"]) {
      expect(ids({ path, slot: "left", placement: undefined })).toEqual(["mistakes", "ad_free"]);
    }
  });
  it("never asks an account holder to sign up", () => {
    for (const slot of ["left", "right", "inline", "dock"] as const) expect(ids({ slot })).not.toContain("save");
  });
  it("sells nothing while Plus cannot be bought", () => {
    expect(ids({ plus: false })).toEqual([]);
  });
  it("does not repeat what Home already promotes", () => {
    expect(ids({ path: "/dashboard/", placement: "dashboard-bottom" })).toEqual(["ad_free", "library", "mistakes"]);
  });
  it("keeps JEE-only features off NEET pages", () => {
    expect(ids({ path: "/neet/physics/optics/" })).not.toContain("patterns");
  });
  it("does not offer papers when they are off or the allowance is unknown", () => {
    expect(ids({ path: "/jee/mock-tests/", papers: false })).not.toContain("mock_tests");
  });
  it("rotates, avoiding the one just shown and any already on the page", () => {
    const list = campaignsFor(base);
    const first = pickCampaign(list, 0, null)!;
    expect(pickCampaign(list, 1, first.id)!.id).not.toBe(first.id);
    expect(pickCampaign(list, 0, first.id)!.id).not.toBe(first.id);
    expect(pickCampaign(list, 0, null, new Set([first.id]))!.id).not.toBe(first.id);
    expect(pickCampaign(list, 0, null, new Set(list.map((c) => c.id)))).toBeNull();
  });
  it("states the free allowance it is given, and invents no prices or promises", () => {
    expect(fill(CAMPAIGNS.mock_tests, 2).shout[0]).toBe("2 papers.");
    for (const c of Object.values(CAMPAIGNS)) expect(`${c.shout.join(" ")} ${c.body}`).not.toMatch(/₹|\bRs\b|%|guarantee/i);
  });
});
