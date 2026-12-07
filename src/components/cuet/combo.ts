/**
 * A visitor's CUET UG subject combination, kept in this browser until they sign in (then it is saved to their account
 * with PUT /me/cuet/subjects and the account's selection wins). Segments only, e.g. ["english", "economics"].
 */
const KEY = "tp-cuet-combo";
const SEG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function readCombo(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && SEG.test(x)).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function writeCombo(segments: string[]): void {
  try {
    if (segments.length) localStorage.setItem(KEY, JSON.stringify(segments));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the combination lasts for this page only */
  }
}

/** "cuet-ug-economics" → "economics" (paper sections carry the API subject slug). */
export function segmentOfSlug(slug: string): string {
  return slug.replace(/^cuet-ug-/, "");
}
