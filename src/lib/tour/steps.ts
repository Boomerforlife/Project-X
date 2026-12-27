/**
 * The signed-in site tour: what it says, what it points at, when it may start by itself, and where its card goes.
 * Kept free of React so the header can ask for a replay without importing the tour itself.
 */

export type TourStep = {
  id: string;
  /** `data-tour` value to point at, or null for a centred card. `nav-*` values follow the nav item ids. */
  target: string | null;
  title: string;
  body: string;
};

export const TOUR_STEPS: readonly TourStep[] = [
  { id: "welcome", target: null, title: "Welcome to Tabby", body: "A quick look around, so you know where things are. Skip it any time." },
  { id: "next-action", target: "next-action", title: "Your next step", body: "Your next step is always here on Home. Start with it when you are not sure what to do." },
  { id: "nav-practice", target: "nav-practice", title: "Practice", body: "Browse subjects and chapters, then answer questions at your own pace." },
  { id: "nav-pyqs", target: "nav-pyqs", title: "PYQs", body: "Previous years' papers. Attempt a full one when you want exam practice." },
  { id: "nav-notebook", target: "nav-notebook", title: "Notebook", body: "Your bookmarks and review list, plus the questions you got wrong. Reattempting mistakes is part of Plus." },
  { id: "nav-progress", target: "nav-progress", title: "Progress", body: "Your level, accuracy and which chapters need more work." },
  { id: "nav-leaderboard", target: "nav-leaderboard", title: "Leaderboard", body: "New questions and fixed mistakes earn XP. See where your week of practice puts you." },
  { id: "account", target: "account", title: "Your account", body: "Your level, study plan and account settings are in this menu. Choose Site tour there to replay this." },
];

export const TOUR_SEEN_KEY = "tabby.tour.v1";
export const TOUR_REQUEST_KEY = "tabby.tour.request";
export const TOUR_EVENT = "tabby:tour";

/** The browser store, or null where there is none or it is blocked. */
export function tourStorage(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function isDashboardPath(pathname: string): boolean {
  return /^\/dashboard(\/cuet)?\/?$/.test(pathname);
}

/** True only when storage is readable and says this browser has not had the tour. */
export function shouldAutoStart(store: Storage | null): boolean {
  if (!store) return false;
  try {
    return store.getItem(TOUR_SEEN_KEY) === null;
  } catch {
    return false;
  }
}

/** False when it could not be saved: an automatic start must then not happen, or it would nag on every visit. */
export function markSeen(store: Storage | null): boolean {
  if (!store) return false;
  try {
    store.setItem(TOUR_SEEN_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** A replay asked for in this page load, so it works with storage blocked too. */
let requested = false;

export function requestReplay(store: Storage | null): void {
  requested = true;
  try {
    store?.setItem(TOUR_REQUEST_KEY, "1");
  } catch {
    /* the in-memory flag holds */
  }
}

export function hasReplayRequest(store: Storage | null): boolean {
  if (requested) return true;
  try {
    return store?.getItem(TOUR_REQUEST_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearReplayRequest(store: Storage | null): void {
  requested = false;
  try {
    store?.removeItem(TOUR_REQUEST_KEY);
  } catch {
    /* nothing was stored */
  }
}

/**
 * Replays the tour. A mounted tour starts at once; pass `defer` when about to navigate to a dashboard, so it starts
 * there instead of on the page being left.
 */
export function startSiteTour({ defer = false }: { defer?: boolean } = {}): void {
  requestReplay(tourStorage("session"));
  if (!defer) window.dispatchEvent(new Event(TOUR_EVENT));
}

export type Box = { top: number; left: number; width: number; height: number };
type Size = { width: number; height: number };

/**
 * Where the card goes, in viewport coordinates: below the target, else above, else beside it, else against the edge
 * furthest from it. Centred with no target. Always inside the viewport.
 */
export function placeCard(target: Box | null, card: Size, view: Size, gap = 12, margin = 12): { top: number; left: number } {
  const maxLeft = view.width - card.width - margin;
  const maxTop = view.height - card.height - margin;
  const clampLeft = (v: number) => Math.max(margin, Math.min(v, maxLeft));
  const clampTop = (v: number) => Math.max(margin, Math.min(v, maxTop));
  if (!target) return { top: clampTop((view.height - card.height) / 2), left: clampLeft((view.width - card.width) / 2) };

  const left = clampLeft(target.left + target.width / 2 - card.width / 2);
  const below = target.top + target.height + gap;
  if (below <= maxTop) return { top: clampTop(below), left };
  const above = target.top - gap - card.height;
  if (above >= margin) return { top: clampTop(above), left };

  const right = target.left + target.width + gap;
  if (right <= maxLeft) return { top: clampTop(target.top), left: right };
  const before = target.left - gap - card.width;
  if (before >= margin) return { top: clampTop(target.top), left: before };
  return { top: target.top + target.height / 2 < view.height / 2 ? clampTop(maxTop) : margin, left };
}
