import type { PlusFeature } from "@projectx/contracts";

/**
 * What the upgrade window says for each Plus feature. One entry per PlusFeature (packages/contracts), so a new gate cannot
 * ship without its own words. Every line must be true of the product as built; `free` says what stays open without paying.
 */
export type UpgradeCopy = { title: string; body: string; benefits: string[]; free: string };

export const UPGRADE_COPY: Record<PlusFeature, UpgradeCopy> = {
  predicted_papers: {
    title: "Practise with every predicted paper",
    body: "Every predicted paper after Paper 01 is part of Tabby Plus.",
    benefits: [
      "75 original questions each, in the JEE Main 2027 pattern",
      "Chapters weighted by what recent papers asked",
      "A worked solution for every question after you submit",
    ],
    free: "Paper 01 is free and stays free.",
  },
  mistake_notebook: {
    title: "Fix the questions you got wrong",
    body: "The mistake notebook is part of Tabby Plus.",
    benefits: [
      "Every question you answered wrong, collected automatically",
      "Tag why it went wrong and reattempt until it is cleared",
      "Start a practice session from your mistakes",
    ],
    free: "Your wrong answers are saved either way. Bookmarks and the review list are free.",
  },
  pattern_notebook: {
    title: "See every question type that keeps coming back",
    body: "The full Most Repeated Question Notebook is part of Tabby Plus.",
    benefits: [
      "Every recurring pattern in every JEE Main chapter, with how often and in which papers it came up",
      "How to approach it, the formulas and the usual traps",
      "Practise a pattern using only its real past questions",
    ],
    free: "Pattern names and counts are free.",
  },
  study_plan: {
    title: "Turn your results into a daily plan",
    body: "Study plans are part of Tabby Plus.",
    benefits: [
      "A 1-week, 2-week or 1-month plan that starts with your weakest chapters",
      "Practice, timed drills and mistakes to redo, sized to your time",
      "A checkpoint test every week that updates the rest of the plan",
    ],
    free: "The diagnostic and its summary are free.",
  },
  paper_analysis: {
    title: "See where the marks went",
    body: "Paper analysis is part of Tabby Plus.",
    benefits: ["Marks won and lost in each chapter", "Time spent on right and wrong answers", "This attempt next to your last one"],
    free: "Your score, subject totals and every solution are free.",
  },
  full_papers: {
    title: "Sit as many full papers as you like",
    body: "Free accounts have a monthly limit on full previous-year papers. Tabby Plus removes it.",
    benefits: ["Unlimited full papers, in the CBT or timed", "Marks by chapter and time per question after each one"],
    free: "Chapter practice, answers and solutions have no limit on Free.",
  },
  premium_problems: {
    title: "Open the whole problem library",
    body: "This problem is part of Tabby Plus.",
    benefits: ["Every library problem", "Every version of each problem, with fresh numbers"],
    free: "Free library problems and all previous-year questions stay open.",
  },
};
