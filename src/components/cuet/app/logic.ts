/**
 * Pure logic for the CUET UG student app (learning player, timed mock, results). No React, no browser globals except
 * where a function says so, so everything here is unit-tested in logic.test.ts.
 *
 * Contract: packages/contracts/src/dto/cuet.ts and dto/practice.ts. The server grades and stores attempts; nothing
 * here decides correctness or a score.
 */
import type { AnswerResponse, PracticeQuestion } from "@projectx/contracts";

// ------------------------------------------------------------------------------------------------------------ answers

/** What the student has chosen on one question, before it is posted. */
export type Draft = { optionIds: string[] } | { value: string };

export function isAnswered(d: Draft | null | undefined): d is Draft {
  if (!d) return false;
  if ("optionIds" in d) return d.optionIds.length > 0;
  return /^-?\d+(\.\d+)?$/.test(d.value.trim());
}

/** Toggle an option. Single-correct questions keep one choice; choosing the same option again clears it. */
export function toggleOption(q: Pick<PracticeQuestion, "question_type">, d: Draft | null | undefined, optionId: string): Draft | null {
  const cur = d && "optionIds" in d ? d.optionIds : [];
  if (q.question_type === "MULTI_MCQ") {
    const next = cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId];
    return next.length ? { optionIds: next } : null;
  }
  return cur.length === 1 && cur[0] === optionId ? null : { optionIds: [optionId] };
}

/** The AnswerResponse the API expects, or null when the draft is not a complete answer for this question type. */
export function toResponse(q: Pick<PracticeQuestion, "question_type">, d: Draft | null | undefined): AnswerResponse | null {
  if (!isAnswered(d)) return null;
  switch (q.question_type) {
    case "SINGLE_MCQ":
      return "optionIds" in d && d.optionIds.length === 1 ? { type: "SINGLE_MCQ", option_id: d.optionIds[0]! } : null;
    case "MULTI_MCQ":
      return "optionIds" in d ? { type: "MULTI_MCQ", option_ids: [...new Set(d.optionIds)].sort() } : null;
    case "NUMERICAL":
      return "value" in d ? { type: "NUMERICAL", value: d.value.trim() } : null;
  }
}

/** A stored response back into a draft (resume, review). */
export function fromResponse(r: AnswerResponse): Draft {
  if (r.type === "SINGLE_MCQ") return { optionIds: [r.option_id] };
  if (r.type === "MULTI_MCQ") return { optionIds: [...r.option_ids] };
  return { value: r.value };
}

/** Option index for a key press: 1-5 or A-E (case-insensitive). Null for anything else. */
export function optionIndexForKey(key: string): number | null {
  if (/^[1-5]$/.test(key)) return Number(key) - 1;
  const k = key.toUpperCase();
  if (/^[A-E]$/.test(k)) return k.charCodeAt(0) - 65;
  return null;
}

/** Shortcuts must never fire while the student is typing (CLAUDE.md §6). */
export function isTypingElement(el: { tagName?: string; isContentEditable?: boolean } | null | undefined): boolean {
  if (!el) return false;
  const t = (el.tagName ?? "").toUpperCase();
  return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || Boolean(el.isContentEditable);
}

// ------------------------------------------------------------------------------------------------------------- marks

/** "+5", "−1", "0" from an API decimal string. Uses a real minus sign. */
export function formatMarks(dec: string | number): string {
  const n = typeof dec === "number" ? dec : Number(dec);
  if (!Number.isFinite(n) || n === 0) return "0";
  const abs = Math.abs(n);
  const s = Number.isInteger(abs) ? String(abs) : String(Number(abs.toFixed(2)));
  return n > 0 ? `+${s}` : `−${s}`;
}

/** Score with sign only when negative ("−3", "12", "12.5"). */
export function formatScore(n: number): string {
  const r = Number.isInteger(n) ? n : Number(n.toFixed(2));
  return r < 0 ? `−${Math.abs(r)}` : String(r);
}

/** 0..1 to "64%"; null to an em dash. */
export function formatPct(v: number | null | undefined): string {
  return v === null || v === undefined || !Number.isFinite(v) ? "—" : `${Math.round(v * 100)}%`;
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${sec ? `${sec} s` : ""}`.trim();
  return `${sec} s`;
}

// ------------------------------------------------------------------------------------------------------------- timer

/**
 * Milliseconds left in a timed session, anchored on the server's `started_at` so a reload never resets the clock.
 * Clamped to [0, limit]: a device clock behind the server would otherwise show more time than the paper allows.
 */
export function remainingMs(startedAtIso: string, limitSec: number, nowMs: number): number {
  const start = Date.parse(startedAtIso);
  const limit = limitSec * 1000;
  if (!Number.isFinite(start)) return limit;
  return Math.max(0, Math.min(limit, start + limit - nowMs));
}

/** "59:59" or "1:05:09". Rounds up so 0:00 shows only when time is really over. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

export const TIMER_WARNINGS_MS = [10 * 60_000, 60_000] as const;

/**
 * The warning threshold crossed between two readings (largest first), or null. A reload that lands already below a
 * threshold does not re-announce it: `prev` is null on the first reading.
 */
export function crossedWarning(prev: number | null, next: number, thresholds: readonly number[] = TIMER_WARNINGS_MS): number | null {
  if (prev === null) return null;
  for (const t of thresholds) if (prev > t && next <= t) return t;
  return null;
}

// ----------------------------------------------------------------------------------------------------------- palette

export type PaletteStatus = "not-visited" | "not-answered" | "answered" | "marked" | "answered-marked";

export function paletteStatus(p: { visited: boolean; answered: boolean; marked: boolean }): PaletteStatus {
  if (p.answered && p.marked) return "answered-marked";
  if (p.marked) return "marked";
  if (p.answered) return "answered";
  return p.visited ? "not-answered" : "not-visited";
}

export const PALETTE_LABEL: Record<PaletteStatus, string> = {
  "not-visited": "Not visited",
  "not-answered": "Not answered",
  answered: "Answered",
  marked: "Marked for review",
  "answered-marked": "Answered and marked for review",
};

export function paletteCounts(statuses: PaletteStatus[]): Record<PaletteStatus, number> {
  const c: Record<PaletteStatus, number> = { "not-visited": 0, "not-answered": 0, answered: 0, marked: 0, "answered-marked": 0 };
  for (const s of statuses) c[s]++;
  return c;
}

// -------------------------------------------------------------------------------------------------------- submission

export type SubmitStatus = "pending" | "done" | "rejected";
/** One answer queued for posting. `clientAttemptId` is fixed once created, so a retry can never double-post. */
export type SubmitItem = { questionId: string; clientAttemptId: string; response: AnswerResponse; status: SubmitStatus; message?: string };
export type SubmitQueue = Record<string, SubmitItem>;

/**
 * The queue for a mock submission: one item per ANSWERED question, in paper order. Items already in `existing` keep
 * their id, response and status (answers are locked once submission begins, so they cannot have changed).
 */
export function planSubmission(
  questions: Pick<PracticeQuestion, "id" | "question_type">[],
  answers: Record<string, Draft | undefined>,
  existing: SubmitQueue | null | undefined,
  newId: () => string,
): SubmitQueue {
  const out: SubmitQueue = {};
  for (const q of questions) {
    const prior = existing?.[q.id];
    if (prior) {
      out[q.id] = prior;
      continue;
    }
    const response = toResponse(q, answers[q.id]);
    if (response) out[q.id] = { questionId: q.id, clientAttemptId: newId(), response, status: "pending" };
  }
  return out;
}

export type SubmitOutcome = "done" | "retry" | "rejected" | "closed";

/**
 * What a failed POST /practice/attempts means for the queue:
 *  - done: the server already holds an answer for this question (ALREADY_ATTEMPTED, or an idempotent replay conflict);
 *  - closed: the session is no longer active (already submitted elsewhere); stop posting and go to results;
 *  - retry: network, rate limit, server or auth trouble; keep the answer and offer a retry;
 *  - rejected: the server refused this answer for good (question withdrawn, invalid); report it, keep it locally.
 */
export function classifySubmitError(e: { status?: number; code?: string } | null | undefined): SubmitOutcome {
  const code = e?.code ?? "";
  const status = e?.status ?? 0;
  if (code === "ALREADY_ATTEMPTED" || code === "IDEMPOTENCY_CONFLICT") return "done";
  if (code === "INVALID_STATE_TRANSITION") return "closed";
  if (code === "NETWORK" || code === "BAD_RESPONSE" || code === "UNAUTHENTICATED" || status === 0 || status === 401 || status === 408 || status === 429 || status >= 500) {
    return "retry";
  }
  return "rejected";
}

export function queueSummary(q: SubmitQueue) {
  const items = Object.values(q);
  return {
    total: items.length,
    done: items.filter((i) => i.status === "done").length,
    pending: items.filter((i) => i.status === "pending").length,
    rejected: items.filter((i) => i.status === "rejected").length,
  };
}

// ------------------------------------------------------------------------------------------------------------ backup

/** Crash/reload backup of a mock attempt (localStorage). A backup only: the server is authoritative after submit. */
export type MockBackup = {
  v: 1;
  sessionId: string;
  slug: string;
  answers: Record<string, Draft>;
  marked: string[];
  visited: string[];
  current: number;
  queue: SubmitQueue | null;
  savedAt: number;
};

function isDraft(v: unknown): v is Draft {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (Array.isArray(o.optionIds)) return o.optionIds.every((x) => typeof x === "string");
  return typeof o.value === "string";
}

const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Parse a stored backup defensively. Returns null when it is missing, corrupt, or for another session. */
export function parseBackup(raw: string | null, sessionId: string): MockBackup | null {
  if (!raw) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!o || o.v !== 1 || o.sessionId !== sessionId) return null;
  const answers: Record<string, Draft> = {};
  if (o.answers && typeof o.answers === "object") {
    for (const [k, v] of Object.entries(o.answers as Record<string, unknown>)) if (isDraft(v)) answers[k] = v;
  }
  let queue: SubmitQueue | null = null;
  if (o.queue && typeof o.queue === "object") {
    queue = {};
    for (const [k, v] of Object.entries(o.queue as Record<string, unknown>)) {
      const it = v as Partial<SubmitItem> | null;
      if (it && typeof it.clientAttemptId === "string" && it.response && typeof it.response === "object" && (it.status === "pending" || it.status === "done" || it.status === "rejected")) {
        queue[k] = { questionId: k, clientAttemptId: it.clientAttemptId, response: it.response as AnswerResponse, status: it.status, ...(it.message ? { message: String(it.message) } : {}) };
      }
    }
  }
  return {
    v: 1,
    sessionId,
    slug: typeof o.slug === "string" ? o.slug : "",
    answers,
    marked: strArr(o.marked),
    visited: strArr(o.visited),
    current: typeof o.current === "number" && Number.isInteger(o.current) && o.current >= 0 ? o.current : 0,
    queue,
    savedAt: typeof o.savedAt === "number" ? o.savedAt : 0,
  };
}

// -------------------------------------------------------------------------------------------------- practice params

export type PracticeParams = {
  subject?: string;
  unit?: string;
  topic?: string;
  difficulty?: ("EASY" | "MEDIUM" | "HARD")[];
  review?: "MISTAKES" | "BOOKMARKS";
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Read and validate the player's query string. Unknown or malformed values are dropped, never sent to the API. */
export function readPracticeParams(get: (k: string) => string | null): PracticeParams {
  const p: PracticeParams = {};
  const slug = (k: string) => {
    const v = get(k);
    return v && SLUG.test(v) && v.length <= 120 ? v : undefined;
  };
  const review = (get("review") ?? "").toUpperCase();
  if (review === "MISTAKES" || review === "BOOKMARKS") p.review = review;
  const subject = slug("subject");
  if (subject) p.subject = subject;
  const unit = slug("unit");
  if (unit) p.unit = unit;
  const topic = slug("topic");
  if (topic) p.topic = topic;
  const diff = (get("difficulty") ?? "")
    .toUpperCase()
    .split(",")
    .filter((d): d is "EASY" | "MEDIUM" | "HARD" => d === "EASY" || d === "MEDIUM" || d === "HARD");
  if (diff.length) p.difficulty = [...new Set(diff)].sort();
  return p;
}

/** Stable storage key for one parameter set, so a reload replays the same session (same client_request_id). */
export function practiceKey(p: PracticeParams): string {
  if (p.review) return `review:${p.review}`;
  return ["s", p.subject ?? "", p.unit ?? "", p.topic ?? "", (p.difficulty ?? []).join(",")].join(":");
}

/** v4 UUID. Uses crypto.randomUUID when present (secure contexts), else getRandomValues. */
export function newUuid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** "cuet-ug-physics" -> "physics" (the URL segment the CUET routes use). */
export function subjectSegment(slugOrSegment: string): string {
  return slugOrSegment.replace(/^cuet-ug-/, "");
}

/** Error reason from an ApiError's details (e.g. NO_QUESTIONS, PREMIUM_REQUIRED). */
export function errorReason(e: unknown): string | null {
  const d = (e as { details?: unknown } | null)?.details;
  if (d && typeof d === "object" && "reason" in d && typeof (d as { reason: unknown }).reason === "string") return (d as { reason: string }).reason;
  return null;
}
