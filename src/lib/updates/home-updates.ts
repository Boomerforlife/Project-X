import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import type { Track } from "@/lib/exams";
import { routes } from "@/lib/routes";

export type HomeUpdate = { title: string; body: string; href: string; tone: "yellow" | "blue" | "green" | "red" };

/** Change the id with each round of updates: a card closed for one round stays closed, and the next round shows again. */
export const UPDATES_ID = "2026-12b";
/** Per tier, so a student who moves to Plus sees what they just opened. */
export const updatesKey = (tier: "FREE" | "PLUS") => `tabby.updates.${UPDATES_ID}.${tier.toLowerCase()}`;

/**
 * What is new for this student, from the published content only: an item whose papers or question types are not live yet is
 * left out. Every line must be true for the tier it is shown to. Predicted papers and question types are JEE Main only.
 */
export function homeUpdates(tier: "FREE" | "PLUS", track: Track, h: AcceleratedHighlights): HomeUpdate[] {
  const jee = track === "jee";
  const xp: HomeUpdate = { title: "XP and leaderboard", body: "Pick a nickname and see where your week stands.", href: routes.leaderboard, tone: "red" };
  const practice: HomeUpdate = { title: "Quicker practice", body: "Practice now opens on your next step.", href: routes.practice(track), tone: "yellow" };
  const items: (HomeUpdate | false)[] =
    tier === "PLUS"
      ? [
          jee && h.paperCount > 0 && { title: `${h.paperCount} predicted papers`, body: "Full length, in the JEE Main 2027 pattern, with worked solutions.", href: routes.predictedPapers, tone: "yellow" },
          jee && h.patternCount > 0 && { title: "Most repeated questions", body: `${h.patternCount} question types, and how to approach each one.`, href: routes.mostRepeated, tone: "blue" },
          !jee && practice,
          { title: "Study plan progress", body: "Your plan now shows how far along each chapter is.", href: routes.studyPlan, tone: "green" },
          xp,
        ]
      : [
          jee && h.freePaperSlug !== null && { title: "A free predicted paper", body: "Paper 01: 75 questions in the JEE Main 2027 pattern.", href: routes.predictedPaper(h.freePaperSlug), tone: "yellow" },
          jee && h.patternCount > 0 && { title: "What keeps coming back", body: `The names and counts of ${h.patternCount} question types, by chapter.`, href: routes.mostRepeated, tone: "blue" },
          !jee && practice,
          xp,
        ];
  return items.filter((x) => x !== false);
}
