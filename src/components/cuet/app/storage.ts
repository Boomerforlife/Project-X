"use client";

/**
 * Browser storage for the CUET app. Every call tolerates private mode / full storage (it then works in memory only for
 * that page). Nothing stored here is authoritative: the server holds sessions and attempts.
 *
 *  - practice request ids (sessionStorage): a reload of /practice/session/cuet/?subject=… replays the same session;
 *  - mock request ids (localStorage): reopening /cbt/cuet/?mock=… resumes the running mock instead of starting another;
 *  - mock backups (localStorage): answers, marks and the submission queue of a running mock (crash/reload recovery).
 */
import { useSyncExternalStore } from "react";
import { newUuid, parseBackup, type Draft, type MockBackup } from "./logic";

function store(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}
function read(kind: "local" | "session", key: string): string | null {
  try {
    return store(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
/** Returns false when the write failed (quota, private mode) so callers can tell the student. */
function write(kind: "local" | "session", key: string, value: string): boolean {
  try {
    const s = store(kind);
    if (!s) return false;
    s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
function remove(kind: "local" | "session", key: string) {
  try {
    store(kind)?.removeItem(key);
  } catch {
    /* ignore */
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ------------------------------------------------------------------------------------------------- practice sessions
const practiceReqKey = (k: string) => `cuet-practice-req:${k}`;

/** The client_request_id for this parameter set, created on first use. */
export function practiceRequestId(key: string): string {
  const cur = read("session", practiceReqKey(key));
  if (cur && UUID.test(cur)) return cur;
  const id = newUuid();
  write("session", practiceReqKey(key), id);
  return id;
}
/** After a session finishes, the same link should start a fresh one. */
export function forgetPracticeRequest(key: string) {
  remove("session", practiceReqKey(key));
}

/** Learning-player drafts (selected, not yet submitted), per session. */
const draftKey = (sessionId: string) => `cuet-practice-drafts:${sessionId}`;
export function loadDrafts(sessionId: string): Record<string, Draft> {
  const raw = read("session", draftKey(sessionId));
  if (!raw) return {};
  try {
    const o = JSON.parse(raw) as Record<string, Draft>;
    return o && typeof o === "object" ? o : {};
  } catch {
    return {};
  }
}
export function saveDrafts(sessionId: string, drafts: Record<string, Draft>) {
  write("session", draftKey(sessionId), JSON.stringify(drafts));
}
export function clearDrafts(sessionId: string) {
  remove("session", draftKey(sessionId));
}

// ------------------------------------------------------------------------------------------------------------- mocks
const mockReqKey = (slug: string) => `cuet-mock-req:${slug}`;

export function storedMockRequestId(slug: string): string | null {
  const v = read("local", mockReqKey(slug));
  return v && UUID.test(v) ? v : null;
}
export function createMockRequestId(slug: string): string {
  const id = newUuid();
  write("local", mockReqKey(slug), id);
  return id;
}
/** Called after a mock is submitted (or found already submitted): the next start is a new attempt. */
export function forgetMockRequest(slug: string) {
  remove("local", mockReqKey(slug));
}

const backupKey = (sessionId: string) => `cuet-mock-backup:${sessionId}`;
export function loadBackup(sessionId: string): MockBackup | null {
  return parseBackup(read("local", backupKey(sessionId)), sessionId);
}
let backupOk = true;
const backupListeners = new Set<() => void>();
export function saveBackup(b: MockBackup): boolean {
  const ok = write("local", backupKey(b.sessionId), JSON.stringify({ ...b, savedAt: Date.now() }));
  if (ok !== backupOk) {
    backupOk = ok;
    backupListeners.forEach((l) => l());
  }
  return ok;
}
/** False after the last backup write failed (private mode, full storage): the UI tells the student to keep the tab open. */
export function useBackupHealthy(): boolean {
  return useSyncExternalStore(
    (l) => {
      backupListeners.add(l);
      return () => {
        backupListeners.delete(l);
      };
    },
    () => backupOk,
    () => true,
  );
}
/** Only after the server has confirmed the submission (session completed). */
export function clearBackup(sessionId: string) {
  remove("local", backupKey(sessionId));
}
