import type { LeaderboardVisibility, XpKind } from "@projectx/contracts";
import type { AttemptMode, ExamId, MarkingScheme, Response, SubjectId } from "@/contracts";

export type ClassLevel = "11" | "12" | "dropper";

export type CosmeticId = "glasses" | "scarf" | "bowtie" | "crown";

export type DemoUser = {
  name: string;
  exam: ExamId;
  /**
   * CUET UG is the student's current exam (target exam `cuet-ug`). CUET has its own app (/dashboard/cuet/), so `exam`
   * stays the JEE/NEET exam the student last used and comes back when they switch.
   */
  cuet?: boolean;
  classLevel: ClassLevel;
  /** Questions per day. */
  dailyGoal: number;
  onboarded: boolean;
  joinedAt: string;
  /** How other students see this one on the leaderboard. Undefined on an API that has no leaderboard yet. */
  leaderboardVisibility?: LeaderboardVisibility;
  /** Chosen leaderboard nickname; null uses `defaultNickname`. Undefined on an API that cannot save one. */
  nickname?: string | null;
  defaultNickname?: string;
  /** Last "What's new" release this account has seen; null for none, undefined when the API does not track it. */
  lastSeenRelease?: string | null;
  cosmetic: CosmeticId | null;
};

/** XP as the server awarded it (GET /users/me/xp). */
export type XpState = {
  total: number;
  today: number;
  week: number;
  /** Progress to today's practice-day bonus. */
  goalDay: { answers: number; needed: number; earned: boolean };
  breakdown: { kind: XpKind; xp: number; count: number }[];
};

/** What one checked answer earned. `xp` is 0 for a repeat, a rushed answer or past the daily cap. */
export type XpEarned = { xp: number; kind: XpKind | null; goalDay: boolean };

export type AttemptSection = {
  id: string;
  name: string;
  subject: SubjectId;
  questionIds: string[];
  marking: MarkingScheme;
  /** Only the best `n` scores of this question type count towards the section (e.g. 5 of 10 numericals, JEE Main 2021/2024). */
  countBest?: { type: "numerical"; n: number };
};

export type Attempt = {
  id: string;
  exam: ExamId;
  mode: AttemptMode;
  kind: "practice" | "paper";
  title: string;
  paperId?: string;
  /** Set when this attempt retries an earlier one. The original is never modified. */
  retryOf?: string;
  scope?: { subject?: SubjectId; chapter?: string; source?: "quick" | "chapter" | "subject" | "mistakes" | "bookmarks" | "review" | "single" };
  questionIds: string[];
  sections: AttemptSection[];
  /**
   * Blocks where only the first `n` answered questions, in question order, count (NEET Section B: 10 of 15 per subject).
   * The block may span sections (our Botany/Zoology subject follows the chapter, not the printed section).
   */
  countFirst?: { questionIds: string[]; n: number }[];
  durationSec: number | null;
  startedAt: string;
  updatedAt: string;
  submittedAt: string | null;
  status: "in_progress" | "submitted";
  current: number;
  elapsedSec: number;
  responses: Record<string, Response>;
  /**
   * API mode only: true for attempts that live in this browser (flagged paper
   * demo). Everything else is a server session and is graded by the server.
   */
  local?: boolean;
};

export const MISTAKE_CATEGORIES = [
  { id: "concept", label: "Conceptual gap" },
  { id: "calculation", label: "Calculation error" },
  { id: "formula", label: "Formula recall" },
  { id: "misread", label: "Misread question" },
  { id: "time", label: "Time pressure" },
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number]["id"];

export type MistakeRecord = {
  questionId: string;
  attemptId: string;
  at: string;
  category: MistakeCategory | null;
  status: "open" | "resolved";
  resolvedAt: string | null;
  reattempts: number;
};

export type DayActivity = { answered: number; correct: number; xp: number; seconds: number; subjects: Partial<Record<SubjectId, number>> };

export type DemoState = {
  v: 2;
  user: DemoUser | null;
  attempts: Record<string, Attempt>;
  bookmarks: Record<string, string>;
  review: Record<string, string>;
  mistakes: Record<string, MistakeRecord>;
  /** API mode, no Plus: the notebook is locked and this is how many open mistakes it holds (`mistakes` stays empty). */
  mistakesLocked?: number;
  /** Keyed by local date YYYY-MM-DD. */
  activity: Record<string, DayActivity>;
  /** Missing until loaded, and on an API without XP: read it through `xpState` (progress.ts). */
  xp?: XpState;
  /** Keyed `attemptId:questionId`: answers checked in this visit. */
  earned?: Record<string, XpEarned>;
  /** Attempt id -> XP the finished session earned, including any paper bonus. */
  sessionXp?: Record<string, number>;
  /** API mode only: server-owned progress that the local rules cannot derive. */
  server?: {
    streak: { current: number; longest: number; todayAttempts: number; goalMetToday: boolean } | null;
    /** subject/chapter -> answered/correct, from GET /users/me/progress. */
    chapters: { subject: SubjectId; chapter: string; answered: number; correct: number }[];
    subjects: { subject: SubjectId; answered: number; correct: number }[];
    weak: { subject: SubjectId; chapter: string; answered: number; accuracy: number }[];
  };
};
