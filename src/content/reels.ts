/**
 * TabbyPrep reels (YouTube Shorts / Instagram Reels), each ending on a real JEE Main PYQ, listed on /reels/.
 * Data lives in reels.json, maintained by the marketing workflow: one entry per reel. A reel appears on the page only
 * once its `publishedAt` has passed, so scheduled reels can be added ahead of time. Entries are validated here, so a bad
 * edit fails the build and the tests instead of shipping a broken link.
 */
import { z } from "zod";
import raw from "./reels.json";

const ReelSchema = z.object({
  number: z.number().int().positive(),
  title: z.string().min(1),
  subject: z.enum(["Physics", "Chemistry", "Mathematics"]),
  chapter: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  /** Site-relative question page, e.g. /jee/questions/<slug>/ */
  questionUrl: z.string().regex(/^\/jee\/questions\/[a-z0-9-]+\/$/),
  youtubeUrl: z.string().regex(/^https:\/\/www\.youtube\.com\/shorts\/[\w-]+$/),
  instagramUrl: z.string().regex(/^https:\/\/www\.instagram\.com\/reel\/[\w-]+\/$/).nullable(),
  publishedAt: z.string().datetime(),
});

export type Reel = z.infer<typeof ReelSchema>;

export const REELS: readonly Reel[] = z
  .array(ReelSchema)
  .refine((r) => new Set(r.map((x) => x.number)).size === r.length, "reel numbers must be unique")
  .parse(raw);

/** Reels already live at `now`, newest first (by publish time, then number). */
export function publishedReels(now: Date, reels: readonly Reel[] = REELS): Reel[] {
  const t = now.getTime();
  return reels
    .filter((r) => Date.parse(r.publishedAt) <= t)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.number - a.number);
}

export const reelLabel = (n: number) => `#${String(n).padStart(3, "0")}`;

/** Link to the question with the reels page as its source, so visits from here can be told apart. */
export const reelQuestionHref = (r: Reel) => `${r.questionUrl}?utm_source=reels_page`;
