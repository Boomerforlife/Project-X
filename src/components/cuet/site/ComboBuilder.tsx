"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import type { CuetCategory, CuetSubjectSummary } from "@projectx/contracts";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cuetDashboard, setCuetSubjects } from "@/lib/api/cuet";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { useAuthStatus } from "@/lib/session/store";
import { readCombo, writeCombo } from "../combo";
import { CATEGORY, CATEGORY_ORDER, CUET_NAME, CUET_ROUTES, SELECTION_DISCLAIMER } from "../meta";
import { CodeChip, plural } from "./ui";

export type ComboSubject = Pick<CuetSubjectSummary, "segment" | "name" | "official_code" | "category" | "published_questions" | "plan_units">;

/** Study plans for CUET: the /plan/ page with these subjects preselected (the diagnostic tests their units). */
export function cuetPlanHref(segments: string[]): string {
  return `/plan/?exam=cuet&subjects=${encodeURIComponent(segments.join(","))}`;
}

/**
 * "Tick your subjects": a student builds their CUET UG combination (up to NTA's per-candidate maximum, from the API's
 * test pattern) and gets their own list of subject pages, past papers and a study plan for exactly those subjects.
 * Visitors keep the combination in this browser; signed-in students save it to their account (the same selection as
 * /dashboard/cuet/). Every subject is listed in the server HTML; only the ticking needs JavaScript.
 */
export function ComboBuilder({ subjects, max, papers }: { subjects: ComboSubject[]; max: number | null; papers: Record<string, number> }) {
  const router = useRouter();
  const { status } = useAuthStatus();
  const signedIn = status === "ready";
  const limit = max ?? 20;
  const [chosen, setChosen] = useState<string[]>([]);
  const [account, setAccount] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const statusId = useId();
  const known = new Set(subjects.map((s) => s.segment));

  // The browser's combination first; a signed-in student's saved selection replaces it once loaded (unless empty).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
    setChosen(readCombo().filter((s) => known.has(s)).slice(0, limit));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    cuetDashboard()
      .then((d) => {
        if (!live) return;
        const saved = d.selected.map((s) => s.segment);
        setAccount(saved);
        if (saved.length) setChosen(saved.slice(0, limit));
      })
      .catch(() => live && setAccount(null));
    return () => {
      live = false;
    };
  }, [signedIn, limit]);

  const update = (next: string[]) => {
    setChosen(next);
    writeCombo(next);
    setError(null);
  };
  const full = chosen.length >= limit;
  const toggle = (seg: string) => update(chosen.includes(seg) ? chosen.filter((x) => x !== seg) : full ? chosen : [...chosen, seg]);
  const picked = chosen.map((seg) => subjects.find((s) => s.segment === seg)).filter((s): s is ComboSubject => Boolean(s));
  const planReady = picked.filter((s) => s.plan_units > 0);
  const savedSame = account !== null && account.length === chosen.length && account.every((s) => chosen.includes(s));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await setCuetSubjects(chosen);
      router.push(CUET_ROUTES.dashboard);
    } catch (e) {
      setError(isApiError(e) && e.status === 400 ? e.message || "That combination isn't allowed." : "Couldn't save your subjects. Check your connection and try again.");
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <fieldset aria-describedby={statusId} className="min-w-0">
        <legend className="text-lg font-semibold">Tick the subjects you are taking</legend>
        <p id={statusId} aria-live="polite" className="mt-1 text-sm text-fg-muted">
          {chosen.length} of {max ?? "any"} chosen{max ? `. NTA lets each candidate take up to ${max} subjects.` : "."}
          {full ? " Untick one to choose another." : ""}
        </p>
        <div className="mt-5 space-y-7">
          {CATEGORY_ORDER.map((c: CuetCategory) => {
            const list = subjects.filter((s) => s.category === c);
            if (!list.length) return null;
            return (
              <div key={c}>
                <h4 className="flex items-center gap-2 border-b border-line pb-2 text-sm font-semibold">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: CATEGORY[c].accent }} />
                  {CATEGORY[c].plural}
                  <span className="font-mono text-xs font-normal text-fg-subtle">{list.length}</span>
                </h4>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {list.map((s) => {
                    const on = chosen.includes(s.segment);
                    return (
                      <li key={s.segment}>
                        <label
                          className={cn(
                            "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors motion-reduce:transition-none",
                            on ? "border-fg bg-surface-2" : "border-transparent hover:border-line-strong",
                            !on && full && "cursor-not-allowed opacity-60",
                          )}
                        >
                          <input type="checkbox" className="size-4 accent-[var(--fg)]" checked={on} disabled={!on && full} onChange={() => toggle(s.segment)} />
                          <CodeChip code={s.official_code} category={s.category} />
                          <span className="min-w-0 flex-1 leading-snug">{s.name}</span>
                          {s.published_questions > 0 ? (
                            <span className="shrink-0 font-mono text-xs tabular-nums text-fg-subtle">{s.published_questions}</span>
                          ) : (
                            <span className="shrink-0 text-xs text-fg-subtle">syllabus</span>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-fg-subtle">Numbers are published practice questions; &ldquo;syllabus&rdquo; means the subject has its syllabus here but no questions yet.</p>
      </fieldset>

      <aside aria-labelledby="combo-h" className="self-start rounded-xl border border-line-strong bg-surface p-5 lg:sticky lg:top-20">
        <h4 id="combo-h" className="text-lg font-semibold">
          Your {CUET_NAME} combination
        </h4>
        {picked.length === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">Nothing ticked yet. Your subjects, their past papers and a study plan for them will show here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {picked.map((s) => (
              <li key={s.segment} className="flex items-center justify-between gap-3 py-2">
                <Link href={CUET_ROUTES.subject(s.segment)} className="min-w-0 truncate underline-offset-4 hover:underline">
                  {s.name}
                </Link>
                <span className="shrink-0 text-xs tabular-nums text-fg-muted">
                  {s.published_questions > 0 ? plural(s.published_questions, "question") : "syllabus only"}
                  {papers[s.segment] ? ` · ${plural(papers[s.segment]!, "paper")}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-col gap-2">
          {signedIn ? (
            <Button onClick={() => void save()} disabled={saving || chosen.length === 0 || savedSame}>
              {saving ? "Saving…" : savedSame ? "Saved to your account" : "Save and open my CUET dashboard"}
            </Button>
          ) : (
            <ButtonLink href={chosen.length ? `/signup/?next=${encodeURIComponent(CUET_ROUTES.dashboard)}` : "#cuet-combo"} pixel aria-disabled={chosen.length === 0}>
              Save my subjects (free account)
            </ButtonLink>
          )}
          {planReady.length > 0 && (
            <ButtonLink href={cuetPlanHref(planReady.map((s) => s.segment))} variant="secondary">
              Make a study plan for {planReady.length === picked.length ? "these subjects" : plural(planReady.length, "of them", "of them")}
            </ButtonLink>
          )}
          {picked.length > 0 && planReady.length < picked.length && (
            <p className="text-xs text-fg-muted">
              {planReady.length === 0 ? "None of these subjects" : `${picked.length - planReady.length} of these`} can be planned yet: study plans need questions sorted by
              unit, which are still being added.
            </p>
          )}
          {chosen.length > 0 && (
            <button type="button" onClick={() => update([])} className="inline-flex min-h-11 items-center justify-center text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
              Clear all
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-bad">
            {error}
          </p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-fg-subtle">
          <Icon name="info" className="mr-1 inline size-3.5 align-[-2px]" />
          {SELECTION_DISCLAIMER}
        </p>
      </aside>
    </div>
  );
}
