"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { CuetDashboard } from "@projectx/contracts";
import { buttonClass } from "@/components/ui/Button";
import { Bar } from "@/components/ui/Primitives";
import { cuetDashboard } from "@/lib/api/cuet";
import { useDemo } from "@/lib/demo/store";
import { routes } from "@/lib/routes";
import { CATEGORY, CUET_ROUTES } from "../meta";
import { plural } from "./ui";

type Load = { state: "loading" } | { state: "ok"; data: CuetDashboard } | { state: "error" };

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * "Your CUET progress" on the public landing. Signed out (and on the server): a sign-up prompt that returns to the CUET
 * dashboard. Signed in: the student's selected subjects and accuracy, read in the browser from GET /me/cuet (never in
 * the cached HTML).
 */
export function CuetProgress() {
  const s = useDemo();
  const signedIn = Boolean(s?.user);
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    cuetDashboard()
      .then((data) => live && setLoad({ state: "ok", data }))
      .catch(() => live && setLoad({ state: "error" }));
    return () => {
      live = false;
    };
  }, [signedIn]);

  if (s === null) return <div aria-hidden className="skeleton h-36 w-full" />;

  if (!signedIn) {
    return (
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg font-semibold">Keep your CUET subjects in one place</p>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-fg-muted">
            With a free account you choose your subjects once, practise them unit by unit, and see your accuracy per subject as questions are added.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={routes.signup(CUET_ROUTES.dashboard)} className={buttonClass({ pixel: true })}>
            Create a free account
          </Link>
          <Link href={routes.login(CUET_ROUTES.dashboard)} className={buttonClass({ variant: "ghost" })}>
            Log in
          </Link>
        </div>
      </div>
    );
  }

  if (load.state === "loading") {
    return (
      <div role="status" aria-label="Loading your CUET progress" className="space-y-3">
        <div className="skeleton h-5 w-48" />
        <div className="skeleton h-16 w-full" />
      </div>
    );
  }

  if (load.state === "error") {
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-fg-muted">Your CUET progress could not be loaded right now. It is safe on your dashboard.</p>
        <Link href={CUET_ROUTES.dashboard} className={buttonClass({ variant: "secondary", size: "sm" })}>
          Open CUET dashboard
        </Link>
      </div>
    );
  }

  const d = load.data;
  if (d.selected.length === 0) {
    return (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg font-semibold">You have not chosen your CUET subjects yet</p>
          <p className="mt-1 text-sm text-fg-muted">
            Pick {d.max_subjects ? `up to ${d.max_subjects}` : "your"} subjects to set up practice. This does not affect your NTA application.
          </p>
        </div>
        <Link href={CUET_ROUTES.dashboard} className={buttonClass({ pixel: true })}>
          Choose subjects
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <div>
            <dt className="text-xs text-fg-muted">Subjects</dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">
              {d.selected.length}
              {d.max_subjects ? <span className="text-base text-fg-subtle">/{d.max_subjects}</span> : null}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Answered</dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">{d.totals.attempted.toLocaleString("en-IN")}</dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">Accuracy</dt>
            <dd className="font-mono text-2xl font-semibold tabular-nums">{d.totals.accuracy === null ? "–" : pct(d.totals.accuracy)}</dd>
          </div>
          {d.totals.mocks_completed > 0 && (
            <div>
              <dt className="text-xs text-fg-muted">Mocks done</dt>
              <dd className="font-mono text-2xl font-semibold tabular-nums">{d.totals.mocks_completed}</dd>
            </div>
          )}
        </dl>
        <Link href={CUET_ROUTES.dashboard} className={buttonClass({ pixel: true })}>
          Open CUET dashboard
        </Link>
      </div>
      <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {d.selected.map((x) => (
          <li key={x.segment} className="min-w-0" style={{ "--cuet-accent": CATEGORY[x.category].accent } as React.CSSProperties}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <Link href={CUET_ROUTES.subject(x.segment)} className="truncate font-medium text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                {x.name}
              </Link>
              <span className="shrink-0 text-xs tabular-nums text-fg-muted">
                {x.attempted > 0 ? `${x.correct}/${x.attempted} correct${x.accuracy !== null ? ` · ${pct(x.accuracy)}` : ""}` : x.published_questions > 0 ? "Not practised yet" : "Questions coming"}
              </span>
            </div>
            <Bar className="mt-2" value={x.accuracy ?? 0} label={`${x.name} accuracy`} colorClass="bg-[var(--cuet-accent)]" />
          </li>
        ))}
      </ul>
      {d.next.reason && <p className="mt-5 text-sm text-fg-muted">Next: {d.next.reason}</p>}
      {d.selected.every((x) => x.published_questions === 0) && (
        <p className="mt-2 text-xs text-fg-subtle">{plural(d.selected.length, "subject")} chosen; practice questions for them are still being prepared.</p>
      )}
    </div>
  );
}
