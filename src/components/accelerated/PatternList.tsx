"use client";

import { promo } from "@/lib/promo/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ChapterPatterns, Pattern, PlusFeature } from "@projectx/contracts";
import type { SubjectId } from "@/contracts";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { UpgradeDialog } from "@/components/billing/UpgradeDialog";
import { RichText } from "@/components/content/RichText";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { toast } from "@/components/ui/Toast";
import { getToken } from "@/lib/api/auth";
import { chapterPatterns } from "@/lib/api/public";
import { PlusFeatureError } from "@/lib/billing/plus-feature";
import { cn } from "@/lib/cn";
import { startPractice, useDemo } from "@/lib/demo/store";
import { routes } from "@/lib/routes";
import { useAuthStatus } from "@/lib/session/store";
import { SUBJECT_STYLE } from "@/lib/subjects";
import { useWhenLoaded } from "@/lib/useWhenLoaded";

const EXAMPLES = 3;

/**
 * One chapter's recurring patterns, most frequent first. The server renders titles and counts; a signed-in student's own view
 * (everything with Plus) is fetched after load, so locked content is never in the page for someone who may not see it.
 */
export function PatternList({ initial, subject, chapter }: { initial: ChapterPatterns; subject: SubjectId; chapter: string }) {
  const { status } = useAuthStatus();
  const [mine, setMine] = useState<ChapterPatterns | null>(null);
  const [upgrade, setUpgrade] = useState<PlusFeature | null>(null);
  const slug = initial.chapter.slug;
  useEffect(() => {
    if (status !== "ready") return;
    let live = true;
    void (async () => {
      const token = await getToken();
      if (!token) return;
      const r = await chapterPatterns(slug, token);
      if (live) setMine(r.data);
    })().catch(() => undefined); // the locked view stays on screen
    return () => {
      live = false;
    };
  }, [status, slug]);
  const data = status === "ready" && mine ? mine : initial;

  const most = data.patterns[0]?.count ?? 1;
  const lockedCount = data.patterns.filter((p) => p.locked).length;

  return (
    <div>
      <UpgradeDialog feature={upgrade} onClose={() => setUpgrade(null)} />
      {lockedCount > 0 && (
        <div className="plus-tint mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line bg-surface p-4">
          <p className="min-w-0 flex-1 basis-64 text-sm">
            <PlusBadge className="mr-2 align-middle" />
            The {data.patterns.length} patterns here open with Plus. You can still see their names and how often each one came up.
          </p>
          <Button size="sm" variant="plus" onClick={() => setUpgrade("pattern_notebook")}>
            What Plus adds
          </Button>
        </div>
      )}
      <ol className="space-y-3">
        {data.patterns.map((p, i) => (
          <PatternCard key={p.slug} p={p} rank={i + 1} most={most} papersTotal={data.papers_total} subject={subject} chapter={chapter} defaultOpen={i === 0} onLocked={() => setUpgrade("pattern_notebook")} />
        ))}
      </ol>
    </div>
  );
}

function PatternCard({ p, rank, most, papersTotal, subject, chapter, defaultOpen, onLocked }: { p: Pattern; rank: number; most: number; papersTotal: number; subject: SubjectId; chapter: string; defaultOpen: boolean; onLocked: () => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const shown = open && !p.locked;
  const id = `pattern-${p.slug}`;
  const years = p.years.map((y) => (y.count > 1 ? `${y.year} ×${y.count}` : String(y.year))).join(", ");
  return (
    <li className={cn("surface-flat overflow-hidden", p.locked && "plus-tint")}>
      <h3>
        <button
          type="button"
          aria-expanded={p.locked ? undefined : shown}
          aria-controls={p.locked ? undefined : id}
          onClick={() => (p.locked ? onLocked() : setOpen((o) => !o))}
          className="flex w-full items-start gap-3 p-4 text-left hover:bg-surface-2 sm:gap-4 sm:p-5"
        >
          <span className="w-6 shrink-0 pt-1 font-pixel text-xs tabular-nums text-fg-muted">{rank}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium leading-snug sm:text-lg">{p.title}</span>
            <span className="mt-1.5 flex items-center gap-3 text-sm text-fg-muted">
              <span aria-hidden className="h-1.5 w-20 shrink-0 bg-surface-3 max-sm:hidden">
                <span className={cn("block h-full", SUBJECT_STYLE[subject].bg)} style={{ width: `${Math.max(8, (p.count / most) * 100)}%` }} />
              </span>
              <span className="tabular-nums">
                <span className="text-fg">{p.count} questions</span> in {p.papers} of {papersTotal} papers
              </span>
            </span>
            <span className="mt-1 block text-xs tabular-nums text-fg-muted">{years}</span>
          </span>
          {p.locked ? (
            <span className="flex shrink-0 items-center gap-1.5 pt-1 text-sm text-plus">
              <PixelIcon name="lock" className="size-4" /> <span className="max-sm:sr-only">Plus</span>
            </span>
          ) : (
            <Icon name="chevronDown" className={cn("mt-1 size-4 shrink-0 text-fg-muted transition-transform motion-reduce:transition-none", shown && "rotate-180")} />
          )}
        </button>
      </h3>
      {shown && (
        <div id={id} className="border-t border-line p-4 sm:p-5 sm:pl-14">
          <PatternBody p={p} subject={subject} chapter={chapter} />
        </div>
      )}
    </li>
  );
}

function PatternBody({ p, subject, chapter }: { p: Pattern; subject: SubjectId; chapter: string }) {
  const [all, setAll] = useState(false);
  const questions = all ? p.questions : p.questions.slice(0, EXAMPLES);
  return (
    <div className="space-y-6">
      <p className="max-w-3xl leading-relaxed">
        <RichText value={p.asks ?? ""} />
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h4 className="text-sm font-medium">How to approach it</h4>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-fg-soft">
            {p.approach.map((x) => (
              <li key={x}>
                <RichText value={x} />
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-5">
          {p.traps.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">Common traps</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-fg-soft">
                {p.traps.map((x) => (
                  <li key={x}>
                    <RichText value={x} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.concepts.length > 0 && (
            <div>
              <h4 className="text-sm font-medium">Concepts</h4>
              <p className="mt-1 text-sm text-fg-soft">
                <RichText value={p.concepts.join(" · ")} />
              </p>
            </div>
          )}
        </div>
      </div>
      {p.formulas.length > 0 && (
        <div>
          <h4 className="text-sm font-medium">Formulas</h4>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {p.formulas.map((f) => (
              <div key={f.name + f.latex} className="min-w-0 rounded-lg bg-surface-2 px-3 py-2">
                <dt className="text-xs text-fg-muted">
                  <RichText value={f.name} />
                </dt>
                <dd className="mt-1 overflow-x-auto">
                  <RichText value={`$${f.latex}$`} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div>
        <h4 className="text-sm font-medium">{all || p.questions.length <= EXAMPLES ? "Past questions" : "Clearest examples"}</h4>
        <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
          {questions.map((q) => (
            <li key={q.id} className={cn("relative px-4 py-3", q.public_page && "hover:bg-surface-2")}>
              {q.public_page ? (
                <Link href={routes.question("jee", q.slug)} className="block text-sm after:absolute after:inset-0">
                  <Excerpt text={q.excerpt} />
                </Link>
              ) : (
                <p className="text-sm">
                  <Excerpt text={q.excerpt} />
                </p>
              )}
              <p className="mt-1 text-xs text-fg-muted">{q.paper ?? q.year}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PractisePattern p={p} subject={subject} chapter={chapter} />
          {p.questions.length > EXAMPLES && (
            <Button variant="ghost" size="sm" onClick={() => setAll((x) => !x)}>
              {all ? "Show fewer" : `Show all ${p.questions.length}`}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Excerpt({ text }: { text: string }) {
  return (
    <span className="line-clamp-2">
      <RichText value={preview(text)} />
    </span>
  );
}

/** An excerpt can be cut inside a formula: drop the unfinished one instead of showing raw TeX. */
function preview(text: string): string {
  const flat = text.replace(/\s+/g, " ");
  return (flat.split("$").length - 1) % 2 === 0 ? flat : `${flat.slice(0, flat.lastIndexOf("$"))}…`;
}

function PractisePattern({ p, subject, chapter }: { p: Pattern; subject: SubjectId; chapter: string }) {
  const s = useDemo();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [upgrade, setUpgrade] = useState<PlusFeature | null>(null);
  const start = useWhenLoaded(s !== null, async () => {
    if (!s?.user) {
      promo()?.requireAccount({ feature: "pattern", returnTo: window.location.pathname });
      return;
    }
    setBusy(true);
    try {
      const count = Math.min(20, p.count);
      const id = await startPractice({ exam: "jee-main", mode: "learning", title: p.title, questionIds: [], count, includeSolved: true, pattern: p.slug, scope: { source: "chapter", subject, chapter } });
      router.push(routes.session(id));
    } catch (e) {
      setBusy(false);
      if (e instanceof PlusFeatureError) setUpgrade(e.feature);
      else toast("Couldn't start the session. Please try again.", { icon: "alert", tone: "warn" });
    }
  });
  return (
    <>
      <UpgradeDialog feature={upgrade} onClose={() => setUpgrade(null)} />
      <Button size="sm" pixel disabled={busy} onClick={() => void start()}>
        <Icon name="play" className="size-4" /> {busy ? "Starting…" : "Practise this pattern"}
      </Button>
    </>
  );
}
