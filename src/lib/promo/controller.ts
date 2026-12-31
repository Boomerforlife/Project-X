/**
 * The one live instance of the sign-in system: holds the pure state (./signin.ts) in session storage, the open window,
 * what the visitor was trying to do, and the aggregate counts. Framework-free so it can be tested; React reads it
 * through ./client.ts.
 *
 * Storage is session-only: it ends with the tab and names nobody. With storage blocked no unprompted prompt is shown
 * (it could not be put away for good); a button that needs an account still opens the window.
 */
import type { AnswerResponseInput } from "@/lib/demo/store";
import type { AnalyticsEvent } from "@/lib/analytics";
import { drawArm, type Arm, type PromoConfig } from "./config";
import { signinPathAllowed, type Audience } from "./eligibility";
import { advance, answered, close, gateDue, gated, newState, offer, optOut, paged, signedIn, takeOver, type GateReason, type PromptKind, type SigninState } from "./signin";
import { SOURCE_KEY as SOURCE, STATE_KEY as STATE } from "./source";

export type SigninFeature = "bookmark" | "practise" | "paper" | "pattern" | "plan";

export type Pending =
  | { kind: "bookmark"; questionId: string }
  | { kind: "answer"; questionId: string; response: AnswerResponseInput; timeSpentSec: number };

export type ModalState = {
  /** The button that needed an account, or null when a prompt was pressed. */
  feature: SigninFeature | null;
  /** Where to come back to after signing in. Null = the page the window is open on. */
  returnTo: string | null;
  /** `<arm>_<surface>`: which ask led here, for the counts. */
  source: string;
  /** Put in the way at a break, rather than opened by the visitor: `answered` questions have not been saved. */
  gate?: { via: GateReason; answered: number };
  /** Where the visitor was heading: taken there if they close the window. */
  continueTo?: string;
};

export type PromoSnapshot = { prompt: { kind: PromptKind; reminder: number } | null; modal: ModalState | null };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Deps = {
  storage: Store;
  config: PromoConfig;
  track: (event: AnalyticsEvent, dim?: string) => void;
  random: () => number;
  now: () => number;
};

const PENDING = "tabby.promo.pending";
const COUNTED = "tabby.promo.counted";
const SEEN = "tabby.promo.seen";
/** A wish (a bookmark) goes stale; answers are work, and last as long as the tab does. */
const PENDING_TTL = 30 * 60_000;
const MAX_ANSWERS = 50;
/** How long a new page is left alone before the window may open on it. */
const SETTLE_MS = 2000;

export type PromoController = ReturnType<typeof createPromoController>;

export function createPromoController({ storage, config, track, random, now }: Deps) {
  let blocked = false;
  const read = <T>(key: string): T | null => {
    try {
      const raw = storage.getItem(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown) => {
    try {
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(value));
    } catch {
      blocked = true;
    }
  };

  const saved = read<SigninState>(STATE);
  // Merged over a fresh state, so a tab that began before a release has every field. An arm that no longer exists is
  // drawn again.
  let state: SigninState = saved?.v === 1 && config.arms[saved.arm] ? { ...newState(saved.arm), ...saved } : newState(drawArm(config, random()));
  write(STATE, state);

  let audience: Audience = "unknown";
  let modal: ModalState | null = null;
  let path = "/";
  let busyCount = 0;
  let visited: string | null = null;
  /** Active time on a newly visited page, until it has been asked whether the window opens on it. */
  let settling: number | null = null;
  const listeners = new Set<() => void>();
  let snapshot: PromoSnapshot = { prompt: null, modal: null };

  const where = () => ({ allowed: signinPathAllowed(path) && !modal, busy: busyCount > 0 });

  /** Publishes only real changes, so subscribers do not re-render every tick. */
  function publish() {
    const on = state.visible && audience === "anonymous" && !blocked && where().allowed && !where().busy ? state.visible.kind : null;
    const prompt = on ? { kind: on, reminder: state.reminders } : null;
    if (prompt?.kind === snapshot.prompt?.kind && prompt?.reminder === snapshot.prompt?.reminder && modal === snapshot.modal) return;
    snapshot = { prompt, modal };
    listeners.forEach((l) => l());
  }
  function save(next: SigninState) {
    state = next;
    write(STATE, state);
    publish();
  }

  const surface = (kind: PromptKind) => (kind === "reminder" ? `reminder_${state.reminders}` : kind);
  const source = (s: string) => `${state.arm}_${s}`;

  function step() {
    if (audience !== "anonymous" || blocked) return publish();
    const { state: next, events } = offer(state, config, where());
    state = next;
    for (const e of events) {
      if (e === "eligible") track("sign_in_prompt_eligible", source(state.answered ? "card" : "banner"));
      else {
        track("sign_in_prompt_shown", source(surface(state.visible!.kind)));
        seen("signin");
      }
    }
    save(state);
  }

  /** Once a session: a promotion was seen, and later whether the visitor carried on. The gap is the abandonment. */
  function seen(kind: "signin" | "house") {
    const s = read<{ kind: string; continued: boolean; path: string }>(SEEN);
    if (s) return;
    write(SEEN, { kind, continued: false, path });
    track("promo_seen_session", kind);
  }
  function carriedOn(force = false) {
    const s = read<{ kind: string; continued: boolean; path: string }>(SEEN);
    if (!s || s.continued || (!force && s.path === path)) return;
    write(SEEN, { ...s, continued: true });
    track("promo_continued", s.kind);
  }

  const pendingList = () => (read<(Pending & { at: number })[]>(PENDING) ?? []).filter((p) => p.kind === "answer" || now() - p.at < PENDING_TTL);

  /** Every question answered (its latest answer), and the newest of anything else. */
  function remember(p: Pending) {
    const rest = pendingList().filter((x) => x.kind !== p.kind || (p.kind === "answer" && x.questionId !== p.questionId));
    // Past the cap, the oldest answers give way.
    let spare = p.kind === "answer" ? rest.filter((x) => x.kind === "answer").length - MAX_ANSWERS + 1 : 0;
    write(PENDING, [...rest.filter((x) => !(x.kind === "answer" && spare-- > 0)), { ...p, at: now() }]);
  }

  function open(feature: SigninFeature | null = null, returnTo: string | null = null) {
    const from = feature ? `modal_${feature}` : state.visible ? surface(state.visible.kind) : "modal";
    modal = { feature, returnTo, source: source(from) };
    if (feature) {
      track("sign_in_prompt_shown", modal.source);
      seen("signin");
    } else track("sign_in_cta_clicked", `${modal.source}_open`);
    write(SOURCE, modal.source);
    save(takeOver(state));
  }

  /** Opens the window in the visitor's way, if one is due. */
  function gate(reason: GateReason, continueTo?: string): boolean {
    if (audience !== "anonymous" || blocked || modal || !signinPathAllowed(path) || !gateDue(state, config, reason)) return false;
    modal = { feature: null, returnTo: continueTo ?? null, continueTo, source: source(`gate_${reason}`), gate: { via: reason, answered: state.answered } };
    track("sign_in_prompt_shown", modal.source);
    seen("signin");
    write(SOURCE, modal.source);
    save(gated(state));
    return true;
  }

  return {
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    get: () => snapshot,
    arm: (): Arm => state.arm,
    audience: () => audience,

    setAudience(next: Audience) {
      if (next === audience) return;
      audience = next;
      if (next === "anonymous" && !blocked && !read<boolean>(COUNTED)) {
        write(COUNTED, true);
        track("promo_experiment_session", state.arm);
      }
      if (next === "free" || next === "plus") {
        const from = read<string>(SOURCE);
        if (from && !state.done) track("sign_in_completed", from);
        modal = null;
        save(signedIn(state));
        return;
      }
      publish();
    },

    /** `ms` of active time on `at`. */
    tick(ms: number, at: string) {
      path = at;
      carriedOn();
      if (audience === "anonymous") state = advance(state, ms, where());
      if (settling !== null && (settling += ms) >= SETTLE_MS && audience === "anonymous") {
        settling = null;
        if (busyCount === 0) gate("page");
      }
      step();
    },
    /** A new page: decide at once, without waiting for the next tick. */
    visit(at: string) {
      path = at;
      carriedOn();
      if (at !== visited) {
        // The page landed on is never gated: only the ones moved to.
        if (visited !== null) settling = 0;
        visited = at;
        state = paged(state);
      }
      step();
    },
    /** "Next question" was pressed. True: the window is open instead, and it takes them on when closed. */
    next: (to: string) => gate("next", to),

    /** The visitor is in the middle of something. Call the returned function at the next natural break. */
    busyNow: () => busyCount > 0,
    busy() {
      busyCount += 1;
      publish();
      listeners.forEach((l) => l());
      let held = true;
      return () => {
        if (!held) return;
        held = false;
        busyCount -= 1;
        publish();
        listeners.forEach((l) => l());
      };
    },
    answered() {
      track("question_answered", audience === "anonymous" ? state.arm : "member");
      carriedOn(true);
      save(answered(state));
      step();
    },

    dismiss() {
      if (!state.visible) return;
      track("sign_in_prompt_dismissed", source(surface(state.visible.kind)));
      save(close(state));
    },
    optOut() {
      track("sign_in_prompt_dismissed", `${state.arm}_opt_out`);
      save(optOut(state));
    },

    open: () => open(),
    /** A sign-up promotion was pressed: open the window, counted against where it sat. */
    openFrom(surface: string) {
      modal = { feature: null, returnTo: null, source: source(surface) };
      track("sign_in_cta_clicked", `${modal.source}_open`);
      write(SOURCE, modal.source);
      save(takeOver(state));
    },
    requireAccount({ feature, returnTo = null, pending }: { feature: SigninFeature; returnTo?: string | null; pending?: Pending }) {
      if (pending) remember(pending);
      open(feature, returnTo);
    },
    method(m: "google" | "email" | "login") {
      if (modal) track("sign_in_cta_clicked", `${modal.source}_${m}`);
    },
    closeModal() {
      if (!modal) return;
      track("sign_in_prompt_dismissed", modal.source);
      // "Maybe later" means the button's wish is dropped. The answers given are still worth keeping.
      write(PENDING, pendingList().filter((p) => p.kind === "answer"));
      write(SOURCE, null);
      modal = null;
      save(takeOver(state));
    },

    remember,
    takePending(): Pending[] {
      const list = pendingList().map((p) => (p.kind === "answer" ? { kind: p.kind, questionId: p.questionId, response: p.response, timeSpentSec: p.timeSpentSec } : { kind: p.kind, questionId: p.questionId }));
      write(PENDING, null);
      return list;
    },
    /** A house promotion was really on screen. */
    houseSeen: () => seen("house"),
  };
}
