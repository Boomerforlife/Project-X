import { describe, expect, it } from "vitest";
import { DEFAULT_PROMO, resolvePromo } from "./config";
import { advance, answered, close, gateDue, gated, newState, offer, optOut, paged, signedIn, takeOver, type SigninState } from "./signin";

const cfg = DEFAULT_PROMO;
const sec = 1000;
const gap = cfg.reminderEveryMs / sec;
const open = { allowed: true, busy: false };
const start = (arm: SigninState["arm"] = "standard") => newState(arm);

/** `seconds` of active time on a calm page, one second at a time, as the ticker does it. */
function run(s: SigninState, seconds: number, where = open): SigninState {
  for (let i = 0; i < seconds; i++) s = offer(advance(s, sec, where), cfg, where).state;
  return s;
}

describe("first prompt", () => {
  it("shows nothing before 30s of browsing, then a banner", () => {
    expect(run(start(), 29).visible).toBeNull();
    expect(run(start(), 30).visible?.kind).toBe("banner");
  });

  it("after a first answer, shows the compact card at 20s", () => {
    expect(run(answered(start()), 19).visible).toBeNull();
    expect(run(answered(start()), 20).visible?.kind).toBe("card");
  });

  it("an answer after 20s brings the card at once, at that break", () => {
    const s = offer(answered(run(start(), 25)), cfg, open).state;
    expect(s.visible?.kind).toBe("card");
  });

  it("never appears while busy with a question, and waits for the break", () => {
    const busy = run(start(), 120, { allowed: true, busy: true });
    expect(busy.visible).toBeNull();
    expect(offer(busy, cfg, open).state.visible?.kind).toBe("banner");
  });

  it("never appears on a suppressed page such as the CBT", () => {
    expect(run(start(), 700, { allowed: false, busy: false }).visible).toBeNull();
  });

  it("reports eligibility once, even while it has to wait", () => {
    let s = run(start(), 29);
    const waiting = { allowed: true, busy: true };
    s = advance(s, sec, waiting);
    const first = offer(s, cfg, waiting);
    expect(first.events).toEqual(["eligible"]);
    expect(offer(first.state, cfg, waiting).events).toEqual([]);
  });
});

describe("reminders", () => {
  const dismissed = () => close(run(start(), 30));

  it("stays quiet for the snooze, in active time, after a dismissal", () => {
    expect(run(dismissed(), gap - 1).visible).toBeNull();
    expect(run(dismissed(), gap).visible?.kind).toBe("reminder");
  });

  it("shows at most three reminders a session", () => {
    let s = dismissed();
    for (let n = 1; n <= 3; n++) {
      s = run(s, gap);
      expect(s.visible?.kind).toBe("reminder");
      expect(s.reminders).toBe(n);
      s = close(s);
    }
    expect(run(s, 3600).visible).toBeNull();
  });

  it("retires an ignored prompt after its time on screen, and snoozes", () => {
    const s = run(run(start(), 30), cfg.promptVisibleMs / sec);
    expect(s.visible).toBeNull();
    expect(run(s, gap - 1).visible).toBeNull();
    expect(run(s, gap).visible?.kind).toBe("reminder");
  });

  it("does not age a prompt that is hidden behind a question or suppressed page", () => {
    const s = run(run(start(), 30), 500, { allowed: false, busy: false });
    expect(s.visible?.kind).toBe("banner");
  });

  it("'don't show again this session' ends all of them", () => {
    expect(run(optOut(run(start(), 30)), 3600).visible).toBeNull();
  });

  it("opening the sign-in window from a feature counts as the ask, and snoozes", () => {
    const s = takeOver(start());
    expect(run(s, gap - 1).visible).toBeNull();
    expect(run(s, gap).visible?.kind).toBe("reminder");
  });
});

describe("sign-in and experiment", () => {
  it("stops everything after a successful sign-in", () => {
    const s = signedIn(run(start(), 30));
    expect(s.visible).toBeNull();
    expect(run(s, 3600).visible).toBeNull();
  });

  it("the control group is never prompted", () => {
    expect(run(answered(start("control")), 3600).visible).toBeNull();
  });

  it("the gentle arm gets prompts but no window in its way", () => {
    expect(run(start("gentle"), 30).visible?.kind).toBe("banner");
    expect(gateDue({ ...start("gentle"), answered: 9, pages: 9, activeMs: 999_000 }, cfg, "next")).toBe(false);
    expect(gateDue({ ...start("gentle"), answered: 9, pages: 9, activeMs: 999_000 }, cfg, "page")).toBe(false);
  });
});

describe("the window put in the way", () => {
  const after = (s: SigninState, answers: number) => Array.from({ length: answers }).reduce<SigninState>((x) => answered(x), s);
  const later = (s: SigninState, seconds: number) => ({ ...s, activeMs: s.activeMs + seconds * sec });

  it("opens at the second answer's 'next', then every third", () => {
    expect(gateDue(after(start(), 1), cfg, "next")).toBe(false);
    const two = after(start(), 2);
    expect(gateDue(two, cfg, "next")).toBe(true);
    const s = later(gated(two), 60);
    expect(gateDue(after(s, 2), cfg, "next")).toBe(false);
    expect(gateDue(after(s, 3), cfg, "next")).toBe(true);
  });

  it("never twice in quick succession", () => {
    expect(gateDue(after(gated(after(start(), 2)), 3), cfg, "next")).toBe(false);
  });

  it("opens while browsing only after a few pages and some time, then not for a while", () => {
    const pages = (n: number) => Array.from({ length: n }).reduce<SigninState>((x) => paged(x), start());
    expect(gateDue(later(pages(2), 200), cfg, "page")).toBe(false);
    expect(gateDue(later(pages(3), 44), cfg, "page")).toBe(false);
    const due = later(pages(3), 45);
    expect(gateDue(due, cfg, "page")).toBe(true);
    const s = gated(due);
    expect(gateDue(later(s, 299), cfg, "page")).toBe(false);
    expect(gateDue(later(s, 300), cfg, "page")).toBe(true);
  });

  it("stops at the session's cap, on opt-out and on sign-in", () => {
    const due = after(start(), 40);
    expect(gateDue({ ...due, gates: cfg.gate.maxPerSession, activeMs: 9e6 }, cfg, "next")).toBe(false);
    expect(gateDue(optOut(due), cfg, "next")).toBe(false);
    expect(gateDue(signedIn(due), cfg, "next")).toBe(false);
  });
});

describe("settings", () => {
  it("takes overrides in seconds and clamps nonsense", () => {
    const p = resolvePromo('{"reminderEverySec":60,"maxReminders":99,"arms":{"control":{"weight":0}}}');
    expect(p.reminderEveryMs).toBe(60_000);
    expect(p.maxReminders).toBe(3);
    expect(p.arms.control.weight).toBe(0);
    expect(p.arms.standard.afterQuestionMs).toBe(20_000);
  });

  it("falls back to the defaults on bad JSON", () => {
    expect(resolvePromo("{")).toEqual(DEFAULT_PROMO);
  });
});
