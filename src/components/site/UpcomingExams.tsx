import type { ExamId } from "@/contracts";
import { cn } from "@/lib/cn";

/**
 * Quiet "coming soon" strip for exams without published questions yet (NEET UG, JEE Advanced).
 * Plain text only: no links and no dates, since those routes are not ready for students. Each exam drops out of the strip
 * by itself once it is live (`live` = exam ids with content), and the strip disappears when nothing is upcoming.
 */
const UPCOMING: { id: ExamId; name: string; dot: string | null }[] = [
  { id: "neet", name: "NEET UG", dot: "bg-biology" },
  { id: "jee-advanced", name: "JEE Advanced", dot: null },
];

export function UpcomingExams({ live, className }: { live: Iterable<ExamId>; className?: string }) {
  const liveIds = new Set(live);
  const upcoming = UPCOMING.filter((e) => !liveIds.has(e.id));
  if (upcoming.length === 0) return null;
  return (
    <section aria-label="Coming to TabbyPrep" className={cn("mx-auto max-w-6xl px-4 sm:px-6", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <p className="eyebrow">Coming to TabbyPrep</p>
        <ul className="flex flex-wrap gap-2">
          {upcoming.map((exam) => (
            <li key={exam.id} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-fg-soft">
              {exam.dot && <span aria-hidden className={cn("size-1.5 rounded-full", exam.dot)} />}
              <span>{exam.name}</span>
              <span className="rounded-full border border-line px-2 py-0.5 text-xs text-fg-muted">Coming soon</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-sm text-fg-muted">
        We are starting with JEE Main. {upcoming.map((e) => e.name.replace(" UG", "")).join(" and ")} practice{" "}
        {upcoming.length > 1 ? "are" : "is"} on the way.
      </p>
    </section>
  );
}
