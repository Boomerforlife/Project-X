/**
 * Reassurance lines for longer waits. They are tone only: never a progress claim, never "done" or "almost there".
 * pickMessage() draws from a shuffle bag kept in sessionStorage, so a line does not repeat within a session until the
 * pool is used up, and never twice in a row. It works with storage blocked (falls back to in-memory state).
 */
export const POOLS = {
  general: [
    "You’ve got this.",
    "One step at a time.",
    "Every question you solve takes you closer.",
    "Focus on the next question, not the whole syllabus.",
    "Consistency beats last-minute panic.",
    "You’re doing better than you think.",
    "Even Newton had to start somewhere.",
    "Take a breath. We’ve got the arithmetic.",
    "Your future self will thank you for today.",
    "One more question. Future you says thanks.",
  ],
  diagnostic: [
    "Let’s figure out where you stand.",
    "Looking for your strengths.",
    "Mapping where to start.",
    "Your next steps are taking shape.",
    "You’ve got this.",
    "One step at a time.",
    "You’re doing better than you think.",
  ],
} as const;

export type PoolName = keyof typeof POOLS;
type Store = Pick<Storage, "getItem" | "setItem">;
type Bag = { bag: string[]; last: string | null };

const memory = new Map<string, string>();
const memoryStore: Store = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };

/** Test helper: clears the in-memory fallback. */
export function resetReassurance() {
  memory.clear();
}

function sessionStore(): Store | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function read(store: Store, key: string, valid: readonly string[]): Bag {
  try {
    const raw = store.getItem(key);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Bag>;
      if (Array.isArray(p.bag)) return { bag: p.bag.filter((m) => valid.includes(m)), last: typeof p.last === "string" ? p.last : null };
    }
  } catch {
    /* fall through to a fresh bag */
  }
  return { bag: [], last: null };
}

export function pickMessage(pool: PoolName, store?: Store | null, rand: () => number = Math.random): string {
  const all: readonly string[] = POOLS[pool];
  const key = `tp:reassure:${pool}`;
  const s: Store = (store === undefined ? sessionStore() : store) ?? memoryStore;
  const state = read(s, key, all);
  if (state.bag.length === 0) {
    let fresh = shuffle(all, rand);
    // Never start a new bag with the line shown last.
    if (fresh.length > 1 && fresh[0] === state.last) fresh = [...fresh.slice(1), fresh[0]!];
    state.bag = fresh;
  }
  const msg = state.bag.shift()!;
  const saved = JSON.stringify({ bag: state.bag, last: msg } satisfies Bag);
  try {
    s.setItem(key, saved);
  } catch {
    // Storage refused the write: keep behaviour correct in memory for this page.
    memoryStore.setItem(key, saved);
  }
  return msg;
}
