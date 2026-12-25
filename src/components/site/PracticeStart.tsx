"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelBar } from "@/components/ui/Primitives";
import { toast } from "@/components/ui/Toast";
import type { SubjectId } from "@/contracts";
import { cn } from "@/lib/cn";
import type { Track } from "@/lib/exams";
import { quickPractice } from "@/lib/demo/launch";
import { inProgress, useDemo } from "@/lib/demo/store";
import { routes } from "@/lib/routes";
import { SUBJECT_STYLE } from "@/lib/subjects";

/**
 * The Practice page's opening for signed-in students, in place of the public introduction: start something now, carry on
 * with what is open, or jump to a subject. The server and signed-out visitors get the public hero (SignedOutOnly).
 */
export function PracticeStart({ track, examName, subjects, chapterNames }: { track: Track; examName: string; subjects: { id: SubjectId; name: string }[]; chapterNames: Record<string, string> }) {
  const s = useDemo();
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const user = s?.user;
  if (!s || !user) return null;

  const open = inProgress(s);
  const resume = open.find((a) => a.exam === user.exam) ?? open[0];
  const done = resume ? resume.questionIds.filter((q) => (resume.mode === "learning" ? resume.responses[q]?.checked : resume.responses[q]?.answer)).length : 0;
  const weak = s.server?.weak?.[0];
  const weakName = weak ? chapterNames[`${weak.subject}/${weak.chapter}`] : undefined;

  const quick = async () => {
    setStarting(true);
    try {
      const id = await quickPractice(user.exam);
      if (id) router.push(routes.session(id));
      else {
        setStarting(false);
        toast("You've solved everything there. Open a chapter to include solved questions.", { icon: "info", tone: "warn" });
      }
    } catch {
      setStarting(false);
      toast("Couldn't start the session. Please try again.", { icon: "alert", tone: "warn" });
    }
  };

  const tile = "surface flex min-w-0 flex-col p-5";
  return (
    <section aria-labelledby="practice-h" className="border-b border-line">
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6 sm:pt-10">
        <p className="eyebrow">{examName}</p>
        <h1 id="practice-h" className="mt-2 text-3xl font-semibold sm:text-4xl">
          Practice
        </h1>
        <div className={cn("mt-6 grid gap-3", resume || weakName ? "md:grid-cols-2" : "", resume && weakName && "lg:grid-cols-3")}>
          {resume && (
            <div className={cn(tile, "border-line-strong")}>
              <p className="text-sm text-fg-muted">Continue</p>
              <p className="mt-1 line-clamp-2 font-semibold">{resume.title}</p>
              <PixelBar value={done / Math.max(1, resume.questionIds.length)} segments={16} className="mt-3 h-1.5" label={`${done} of ${resume.questionIds.length} done`} />
              <p className="mt-1.5 text-xs tabular-nums text-fg-muted">
                {done} of {resume.questionIds.length} done
              </p>
              <ButtonLink pixel className="mt-4 w-full" href={resume.mode === "cbt" ? routes.cbt(resume.id) : routes.session(resume.id)}>
                <Icon name="play" className="size-4" /> Continue
              </ButtonLink>
            </div>
          )}
          <div className={tile}>
            <p className="text-sm text-fg-muted">Quick practice</p>
            <p className="mt-1 font-semibold">10 mixed questions</p>
            <p className="mb-4 mt-1 text-sm text-fg-muted">Ones you have not solved yet, with an answer check after each.</p>
            <Button variant={resume ? "secondary" : "primary"} pixel={!resume} className="mt-auto w-full sm:w-auto sm:self-start" disabled={starting} onClick={quick}>
              <Icon name="zap" className="size-4" /> {starting ? "Starting…" : "Start 10 questions"}
            </Button>
          </div>
          {weak && weakName && (
            <div className={tile}>
              <p className="text-sm text-fg-muted">Weakest chapter</p>
              <p className="mt-1 line-clamp-2 font-semibold">{weakName}</p>
              <p className="mb-4 mt-1 text-sm tabular-nums text-fg-muted">
                {Math.round(weak.accuracy * 100)}% over {weak.answered} questions
              </p>
              <ButtonLink variant="secondary" className="mt-auto w-full sm:w-auto sm:self-start" href={routes.chapterPractise(track, weak.subject, weak.chapter)}>
                <Icon name="target" className="size-4" /> Practise it
              </ButtonLink>
            </div>
          )}
        </div>
        <nav aria-label="Jump to" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:flex-wrap sm:px-0">
          {subjects.map((x) => (
            <Link key={x.id} href={`#${x.id}`} className={cn("inline-flex min-h-11 shrink-0 items-center rounded-md border border-line px-3 text-sm hover:border-line-strong", SUBJECT_STYLE[x.id].text)}>
              {x.name}
            </Link>
          ))}
          <Link href={routes.allQuestions} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-line px-3 text-sm text-fg-soft hover:border-line-strong hover:text-fg">
            <Icon name="list" className="size-4" /> All questions
          </Link>
          <Link href={`/${track}/chapter-weightage/`} className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-line px-3 text-sm text-fg-soft hover:border-line-strong hover:text-fg">
            Chapter-wise weightage
          </Link>
        </nav>
      </div>
    </section>
  );
}
