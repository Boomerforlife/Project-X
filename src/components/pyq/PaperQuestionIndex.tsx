import Link from "next/link";
import { richTextToPlain } from "@/components/content/RichText";
import { Icon } from "@/components/ui/Icon";
import type { SubjectId } from "@/contracts";
import type { PyqPaperQuestion } from "@/lib/data/pyq";
import type { Track } from "@/lib/exams";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { SUBJECT_STYLE } from "@/lib/subjects";

type Section = { subject: SubjectId; name: string; questions: PyqPaperQuestion[] };

/**
 * What a previous-year paper actually asked: per subject, the chapters it covered (with counts, linked to the chapter
 * pages) and an index of every question linked to its own page. The chapter mix is shown; the question list is
 * collapsed, so a student who wants to sit the paper as a mock is not shown its questions by accident.
 */
export function PaperQuestionIndex({
  track,
  questions,
  sections,
  className,
}: {
  track: Track;
  questions: PyqPaperQuestion[];
  /** The paper's sections, for subject names and order. */
  sections: { subject: SubjectId | null; name: string }[];
  className?: string;
}) {
  if (questions.length === 0) return null;
  const bySubject: Section[] = [];
  for (const sec of sections) {
    if (!sec.subject || bySubject.some((s) => s.subject === sec.subject)) continue;
    const list = questions.filter((q) => q.subject === sec.subject);
    if (list.length) bySubject.push({ subject: sec.subject, name: sec.name, questions: list });
  }
  if (bySubject.length === 0) return null;

  return (
    <section aria-labelledby="paper-chapters" className={className}>
      <h2 id="paper-chapters" className="text-lg font-semibold">
        Chapters asked in this paper
      </h2>
      <p className="mt-1 text-sm text-fg-muted">How many questions came from each chapter, counted from the questions published here.</p>
      <div className="mt-5 grid gap-6 md:grid-cols-3">
        {bySubject.map((s) => (
          <div key={s.subject}>
            <h3 className={cn("font-pixel text-xs uppercase tracking-[0.2em]", SUBJECT_STYLE[s.subject].text)}>{s.name}</h3>
            <ul className="mt-3 space-y-1.5 text-sm max-sm:space-y-0">
              {chapterMix(s.questions).map((c) => (
                <li key={c.slug} className="flex items-baseline justify-between gap-3 max-sm:items-center">
                  <Link href={routes.chapter(track, s.subject, c.slug)} className="min-w-0 text-fg-soft underline-offset-4 hover:text-fg hover:underline max-sm:flex max-sm:min-h-11 max-sm:flex-1 max-sm:items-center">
                    {c.name}
                  </Link>
                  <span className="shrink-0 tabular-nums text-fg-muted">{c.count}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <details className="group mt-8 rounded-xl border border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
          <span className="font-semibold">All {questions.length} questions in this paper</span>
          <Icon name="chevronDown" className="size-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="space-y-8 border-t border-line px-5 py-5">
          {bySubject.map((s) => (
            <div key={s.subject}>
              <h3 className={cn("mb-3 font-pixel text-xs uppercase tracking-[0.2em]", SUBJECT_STYLE[s.subject].text)}>{s.name}</h3>
              <ol className="space-y-2 text-sm">
                {s.questions.map((q, i) => (
                  <li key={q.id} className="flex gap-3">
                    <span className="w-10 shrink-0 tabular-nums text-fg-subtle">{label(q, i)}</span>
                    <span className="min-w-0">
                      {q.publicPage ? (
                        <Link href={routes.question(track, q.slug)} className="line-clamp-2 text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                          {linkText(q)}
                        </Link>
                      ) : (
                        <span className="line-clamp-2 text-fg-soft">{linkText(q)}</span>
                      )}
                      <span className="text-xs text-fg-muted">{q.chapterName}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

/** Chapters of one subject's questions, most-asked first. */
function chapterMix(qs: PyqPaperQuestion[]): { slug: string; name: string; count: number }[] {
  const by = new Map<string, { slug: string; name: string; count: number }>();
  for (const q of qs) {
    const c = by.get(q.chapter) ?? { slug: q.chapter, name: q.chapterName, count: 0 };
    c.count += 1;
    by.set(q.chapter, c);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The printed number ("Q12") when the paper had one, else the position in this subject. */
function label(q: PyqPaperQuestion, i: number): string {
  const n = q.number?.match(/\d+/)?.[0];
  return `Q${n ?? i + 1}`;
}

function linkText(q: PyqPaperQuestion): string {
  const plain = richTextToPlain(q.stem).replace(/\s+/g, " ").trim();
  if (plain.length >= 12) return plain;
  // No readable text (an image-only question): the slug's words.
  return q.slug.replace(/-(jee-main|jee-advanced|neet)-\d{4}(-\d+)?$/, "").replace(/-/g, " ");
}
