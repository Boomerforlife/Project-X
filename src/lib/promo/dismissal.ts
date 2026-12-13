/**
 * "The student closed this card", remembered per browser. With storage blocked a card counts as already dismissed, so
 * nobody is shown something they cannot close for good.
 */
export function isDismissed(key: string, ttlMs?: number, now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return false;
    return ttlMs === undefined || now - Number(raw) < ttlMs;
  } catch {
    return true;
  }
}

export function dismiss(key: string, now: number = Date.now()): void {
  try {
    localStorage.setItem(key, String(now));
  } catch {
    /* storage blocked: the component's own state hides it for this visit */
  }
}
