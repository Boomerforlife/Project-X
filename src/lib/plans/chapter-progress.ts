import type { SubjectId } from "@/contracts";
import type { ItemView } from "./index";

export type ChapterProgressRow = { key: string; subject: SubjectId; name: string; done: number; total: number };

/** Tasks done per chapter of a plan: under way first (most done), then not started, then finished. */
export function chapterProgress(items: Pick<ItemView, "subject" | "chapter" | "chapterName" | "completedAt">[]): ChapterProgressRow[] {
  const rows = new Map<string, ChapterProgressRow>();
  for (const it of items) {
    if (!it.subject || !it.chapter) continue;
    const key = `${it.subject}/${it.chapter}`;
    const row = rows.get(key) ?? { key, subject: it.subject, name: it.chapterName ?? it.chapter, done: 0, total: 0 };
    row.total++;
    if (it.completedAt) row.done++;
    rows.set(key, row);
  }
  const rank = (r: ChapterProgressRow) => (r.done === r.total ? 2 : r.done > 0 ? 0 : 1);
  return [...rows.values()].sort((a, b) => rank(a) - rank(b) || b.done / b.total - a.done / a.total);
}
