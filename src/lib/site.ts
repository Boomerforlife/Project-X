/**
 * Site-wide configuration.
 *
 * `name` is the brand as it is searched and as the domain spells it (tabbyprep.in). Change it here and it propagates
 * to metadata, JSON-LD, the wordmark and llms.txt. `alternateNames` tell search engines the other spellings people use.
 */
export const SITE = {
  name: "TabbyPrep",
  alternateNames: ["Tabby Prep", "Tabby"],
  /** The brand with a space, as many people type it. Shown once in visible text (footer, home title) so a search for
   * "tabby prep" finds the site, not only the JSON-LD alternateName. */
  spacedName: "Tabby Prep",
  tagline: "Free entrance exam practice: JEE, NEET and CUET UG previous-year questions",
  description:
    "TabbyPrep is an entrance exam preparation site for JEE Main, NEET (UG) and CUET UG, with thousands of previous-year questions (PYQs) sorted by chapter or subject, official NTA answer keys, timed practice, full papers in an exam-style CBT, and a mistake notebook.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_IN",
} as const;

/**
 * Official TabbyPrep social accounts, shown in the footer. Profiles with `sameAs: true` are also listed as `sameAs` in
 * the Organization JSON-LD (a profile page, not an invite link). Add an account here only once it exists and is public;
 * invite links must never expire.
 */
export const SOCIAL_PROFILES = [
  { id: "youtube", name: "YouTube", handle: "@TabbyPrep", url: "https://www.youtube.com/@TabbyPrep", sameAs: true },
  { id: "instagram", name: "Instagram", handle: "@tabbyprep", url: "https://www.instagram.com/tabbyprep/", sameAs: true },
  { id: "discord", name: "Discord", handle: "TabbyPrep community", url: "https://discord.gg/hDPXUgu8CR", sameAs: false },
] as const;

/**
 * Where content comes from. "api" only when a base URL is also configured, so a
 * half-configured build falls back to whole-app mock mode (never per entity).
 */
export const DATA_SOURCE: "mock" | "api" =
  process.env.NEXT_PUBLIC_DATA_SOURCE === "api" && process.env.NEXT_PUBLIC_API_BASE_URL ? "api" : "mock";

/**
 * Indexing is OFF unless explicitly enabled AND real data is in use, so sample
 * fixture content can never be crawled as if it were real (CLAUDE.md §14).
 */
export const INDEXABLE = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" && DATA_SOURCE === "api";

export function absoluteUrl(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SITE.url}${p}`;
}
