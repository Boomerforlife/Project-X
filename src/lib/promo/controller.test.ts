import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { AnalyticsEvent } from "@/lib/analytics";
import { DEFAULT_PROMO } from "./config";
import { createPromoController, type PromoController } from "./controller";
import { signupSource } from "./source";

const sec = 1000;

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

let store: ReturnType<typeof memory>;
let track: Mock<(event: AnalyticsEvent, dim?: string) => void>;
let now = 0;
const make = () => createPromoController({ storage: store, config: DEFAULT_PROMO, track, random: () => 0, now: () => now });

function run(c: PromoController, seconds: number, path = "/jee/") {
  for (let i = 0; i < seconds; i++) c.tick(sec, path);
}
const events = () => track.mock.calls.map((x) => `${x[0]}:${x[1] ?? ""}`);

beforeEach(() => {
  store = memory();
  track = vi.fn<(event: AnalyticsEvent, dim?: string) => void>();
  now = 1_000_000;
});

describe("authentication states", () => {
  it("prompts a visitor", () => {
    const c = make();
    c.setAudience("anonymous");
    run(c, 30);
    expect(c.get().prompt?.kind).toBe("banner");
    expect(events()).toContain("sign_in_prompt_shown:standard_banner");
  });

  it.each(["free", "plus", "unknown"] as const)("never prompts a %s account", (audience) => {
    const c = make();
    c.setAudience(audience);
    run(c, 3600);
    expect(c.get().prompt).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  it("closes the prompt and the window the moment the visitor signs in, and credits the prompt that did it", () => {
    const c = make();
    c.setAudience("anonymous");
    run(c, 30);
    c.open();
    c.method("google");
    c.setAudience("free");
    expect(c.get()).toMatchObject({ prompt: null, modal: null });
    expect(events()).toContain("sign_in_completed:standard_banner");
    run(c, 3600);
    expect(c.get().prompt).toBeNull();
  });

  it("does not credit a sign-in that no prompt led to", () => {
    const c = make();
    c.setAudience("anonymous");
    c.setAudience("free");
    expect(events().filter((e) => e.startsWith("sign_in_completed"))).toEqual([]);
    expect(store.getItem("tabby.promo.source")).toBeNull();
  });
});

describe("measuring the experiment", () => {
  it("counts a session once, however often the page is refreshed", () => {
    make().setAudience("anonymous");
    make().setAudience("anonymous");
    expect(events().filter((e) => e.startsWith("promo_experiment_session"))).toEqual(["promo_experiment_session:standard"]);
  });
});

describe("where a new account came from", () => {
  it("names the prompt that led there, else the arm alone", () => {
    const c = make();
    expect(signupSource(store)).toBe("standard_direct");
    c.setAudience("anonymous");
    run(c, 30);
    c.open();
    expect(signupSource(store)).toBe("standard_banner");
  });
});

describe("navigation and refresh", () => {
  it("keeps one prompt across pages instead of asking again", () => {
    const c = make();
    c.setAudience("anonymous");
    run(c, 30, "/jee/");
    run(c, 5, "/resources/");
    expect(c.get().prompt?.kind).toBe("banner");
    expect(events().filter((e) => e.startsWith("sign_in_prompt_shown"))).toHaveLength(1);
  });

  it("keeps the snooze after a page refresh", () => {
    const a = make();
    a.setAudience("anonymous");
    run(a, 30);
    a.dismiss();
    const b = make();
    b.setAudience("anonymous");
    run(b, DEFAULT_PROMO.reminderEveryMs / sec - 1);
    expect(b.get().prompt).toBeNull();
    run(b, 1);
    expect(b.get().prompt?.kind).toBe("reminder");
  });

  it("keeps the session's opt-out after a page refresh", () => {
    const a = make();
    a.setAudience("anonymous");
    run(a, 30);
    a.optOut();
    const b = make();
    b.setAudience("anonymous");
    run(b, 3600);
    expect(b.get().prompt).toBeNull();
  });

  it("never prompts when storage is blocked, but still opens for a feature", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    const c = createPromoController({ storage: { getItem: blocked, setItem: blocked, removeItem: blocked }, config: DEFAULT_PROMO, track, random: () => 0, now: () => now });
    c.setAudience("anonymous");
    run(c, 700);
    expect(c.get().prompt).toBeNull();
    c.requireAccount({ feature: "bookmark" });
    expect(c.get().modal?.feature).toBe("bookmark");
  });
});

describe("the window put in the way", () => {
  const visitor = () => {
    const c = make();
    c.setAudience("anonymous");
    c.visit("/jee/questions/a/");
    return c;
  };

  it("takes the place of 'Next question' after two answers, and remembers where they were going", () => {
    const c = visitor();
    c.answered();
    expect(c.next("/jee/questions/b/")).toBe(false);
    c.answered();
    expect(c.next("/jee/questions/b/")).toBe(true);
    expect(c.get().modal).toMatchObject({ continueTo: "/jee/questions/b/", gate: { via: "next", answered: 2 } });
    expect(events()).toContain("sign_in_prompt_shown:standard_gate_next");
  });

  it("opens a moment after moving to a third page, never on the page landed on", () => {
    const c = visitor();
    run(c, 60, "/jee/questions/a/");
    expect(c.get().modal).toBeNull();
    c.visit("/jee/");
    c.visit("/jee/physics/");
    run(c, 1, "/jee/physics/");
    expect(c.get().modal).toBeNull();
    run(c, 1, "/jee/physics/");
    expect(c.get().modal?.gate?.via).toBe("page");
  });

  it("never opens over a question being answered, on an exam page or for an account", () => {
    const busy = visitor();
    run(busy, 60, "/jee/questions/a/");
    busy.busy();
    busy.visit("/jee/");
    busy.visit("/jee/questions/b/");
    run(busy, 10, "/jee/questions/b/");
    expect(busy.get().modal).toBeNull();

    const exam = visitor();
    run(exam, 60, "/jee/questions/a/");
    exam.visit("/jee/");
    exam.visit("/cbt/");
    run(exam, 10, "/cbt/");
    expect(exam.get().modal).toBeNull();

    const member = make();
    member.setAudience("free");
    member.answered();
    member.answered();
    expect(member.next("/jee/questions/b/")).toBe(false);
  });
});

describe("questions, exams and features", () => {
  it("hides while a question is unanswered and offers at the break", () => {
    const c = make();
    c.setAudience("anonymous");
    const release = c.busy();
    run(c, 100);
    expect(c.get().prompt).toBeNull();
    c.answered();
    release();
    c.tick(sec, "/jee/questions/x/");
    expect(c.get().prompt?.kind).toBe("card");
  });

  it.each(["/cbt/", "/practice/session/", "/results/", "/pricing/"])("shows nothing on %s", (path) => {
    const c = make();
    c.setAudience("anonymous");
    run(c, 700, path);
    expect(c.get().prompt).toBeNull();
  });

  it("a feature button opens the window at once and remembers what was wanted", () => {
    const c = make();
    c.setAudience("anonymous");
    c.requireAccount({ feature: "bookmark", returnTo: "/jee/questions/x/", pending: { kind: "bookmark", questionId: "q1" } });
    expect(c.get().modal).toMatchObject({ feature: "bookmark", returnTo: "/jee/questions/x/" });
    expect(c.takePending()).toEqual([{ kind: "bookmark", questionId: "q1" }]);
    expect(c.takePending()).toEqual([]);
  });

  it("keeps every question's latest answer for the account about to be made", () => {
    const c = make();
    const answer = (questionId: string, value: string) => c.remember({ kind: "answer", questionId, response: { type: "NUMERICAL", value }, timeSpentSec: 5 });
    answer("q1", "1");
    answer("q2", "2");
    answer("q1", "3");
    now += 60 * 60_000;
    expect(c.takePending()).toMatchObject([
      { questionId: "q2", response: { value: "2" } },
      { questionId: "q1", response: { value: "3" } },
    ]);
  });

  it("drops a pending bookmark after half an hour", () => {
    const c = make();
    c.setAudience("anonymous");
    c.remember({ kind: "bookmark", questionId: "q1" });
    now += 31 * 60_000;
    expect(c.takePending()).toEqual([]);
  });

  it("forgets a feature's wish when the window is dismissed, keeping the answer just given", () => {
    const c = make();
    c.setAudience("anonymous");
    c.remember({ kind: "answer", questionId: "q1", response: { type: "NUMERICAL", value: "2" }, timeSpentSec: 5 });
    c.requireAccount({ feature: "bookmark", pending: { kind: "bookmark", questionId: "q1" } });
    c.closeModal();
    expect(c.takePending().map((p) => p.kind)).toEqual(["answer"]);
  });
});
