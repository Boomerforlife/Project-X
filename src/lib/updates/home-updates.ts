import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import type { Track } from "@/lib/exams";
import { routes } from "@/lib/routes";

export type HomeUpdate = { title: string; body: string; href: string; tone: "yellow" | "blue" | "green" | "red"; /** Part of Tabby Plus, shown to a student without it. */ plus?: boolean };

/** Change the id with each round of updates: a card closed for one round stays closed, and the next round shows again. */
export const UPDATES_ID = "2026-12c";
/** Per tier, so a student who moves to Plus sees what they just opened. */
export const updatesKey = (tier: "FREE" | "PLUS") => `tabby.updates.${UPDATES_ID}.${tier.toLowerCase()}`;

/**
 * What is new, from the published content only: an item whose papers or question types are not live is left out. A Free
 * student sees the same things as a Plus member, with a badge on what is paid and a plain line on what they get free.
 * Predicted papers and question types are JEE Main only.
 */
export function homeUpdates(tier: "FREE" | "PLUS", track: Track | "cuet", h?: AcceleratedHighlights): HomeUpdate[] {
  const free = tier === "FREE";
  const items: (HomeUpdate | false)[] = [
    track === "jee" && !!h?.paperCount && {
      title: `${h.paperCount} predicted papers`,
      body: free ? (h.freePaperSlug ? "JEE Main 2027 pattern. Paper 01 is free, the rest are in Plus." : "Full length, in the JEE Main 2027 pattern.") : "Full length, in the JEE Main 2027 pattern, with worked solutions.",
      href: free && h.freePaperSlug ? routes.predictedPaper(h.freePaperSlug) : routes.predictedPapers,
      tone: "yellow",
    },
    track === "jee" && !!h?.patternCount && {
      title: "Most repeated questions",
      body: free ? `${h.patternCount} question types, ranked by how often they return.` : `${h.patternCount} question types, and how to approach each one.`,
      href: routes.mostRepeated,
      tone: "blue",
      plus: free,
    },
    track === "neet" && { title: "Quicker practice", body: "Practice opens on your next step.", href: routes.practice(track), tone: "yellow" },
    track === "cuet" && { title: "CUET past papers", body: "Real questions, subject by subject.", href: "/cuet/past-papers/", tone: "yellow" },
    track === "cuet" && { title: "Study plan", body: "Daily tasks for the subjects you pick.", href: "/plan/?exam=cuet", tone: "green", plus: free },
    track !== "cuet" && {
      title: "Study plan",
      body: free ? "Take the free test, then follow a daily plan." : "Your plan now shows how far along each chapter is.",
      href: routes.studyPlan,
      tone: "green",
      plus: free,
    },
    { title: "XP and leaderboard", body: "Pick a nickname and see where your week stands.", href: routes.leaderboard, tone: "red" },
  ];
  return items.filter((x) => x !== false);
}
