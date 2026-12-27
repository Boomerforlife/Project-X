"use client";

/**
 * CUET UG dashboard (/dashboard/cuet/): selected subjects with honest content status, the one recommended next step,
 * per-subject units ("Practise this unit", "Take mock"), review of CUET mistakes and bookmarks, recent sessions, weak
 * units and mocks. Subject selection (first visit or "Edit subjects") lives on the same page.
 *
 * Needs only a signed-in account (CuetGate), never the JEE/NEET onboarding. Every count and status comes from the API.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CuetCategory, CuetDashboard, CuetMockSummary, CuetOverview, CuetSubjectDetail, CuetSubjectStats, CuetSubjectSummary } from "@projectx/contracts";
import { CATEGORY, CATEGORY_ORDER, CONTENT_STATUS, CUET_NAME, CUET_ROUTES, SELECTION_DISCLAIMER, provisionalNote, subjectAccent } from "@/components/cuet/meta";
import { useEntitlements } from "@/components/ads/AdsProvider";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { UpgradeDialog } from "@/components/billing/UpgradeDialog";
import { plusFeatureOf } from "@/lib/billing/plus-feature";
import { Button, ButtonLink, inputClass } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import { DashboardSkeleton, Segmented, Skeleton } from "@/components/ui/Primitives";
import { cuetDashboard, cuetMocksForViewer, cuetOverview, cuetSubjectForViewer, setCuetSubjects, startCuetReview } from "@/lib/api/cuet";
import { isApiError } from "@/lib/api/errors";
import { UpdatesCard } from "@/components/updates/UpdatesCard";
import { LevelStrip } from "@/components/xp/LevelPanel";
import { cn } from "@/lib/cn";
import { useDemo } from "@/lib/demo/store";
import { ReferFriendsCard } from "@/components/referrals/ReferFriendsCard";
import { errorReason, formatPct, formatScore, newUuid } from "./logic";
import { readCombo } from "../combo";
import { CuetGate, ErrorPanel, describeError } from "./ui";

const SEG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
type Difficulty = "ANY" | "EASY" | "MEDIUM" | "HARD";

export function CuetDashboardEntry() {
  return (
    <CuetGate fallback={<DashboardSkeleton />}>
      <DashboardLoader />
    </CuetGate>
  );
}

type Data = { dash: CuetDashboard; overview: CuetOverview | null; mocks: CuetMockSummary[] | null };

function DashboardLoader() {
  const [state, setState] = useState<{ phase: "loading" } | { phase: "error"; error: unknown } | { phase: "ready"; data: Data }>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [dash, overview, mocks] = await Promise.all([
          cuetDashboard(),
          cuetOverview()
            .then((r) => r.data)
            .catch(() => null),
          cuetMocksForViewer().catch(() => null),
        ]);
        if (live) setState({ phase: "ready", data: { dash, overview, mocks } });
      } catch (e) {
        if (live) setState({ phase: "error", error: e });
      }
    })();
    return () => {
      live = false;
    };
  }, [nonce]);
  if (state.phase === "loading") return <DashboardSkeleton />;
  if (state.phase === "error") return (
      <ErrorPanel
        error={state.error}
        what="your CUET UG dashboard"
        onRetry={() => {
          setState({ phase: "loading" });
          reload();
        }}
      />
    );
  return <Dashboard data={state.data} reload={reload} />;
}

// --------------------------------------------------------------------------------------------------------- dashboard

function Dashboard({ data, reload }: { data: Data; reload: () => void }) {
  const { dash, overview, mocks } = data;
  const s = useDemo();
  const sp = useSearchParams();
  const rawSubject = sp.get("subject");
  const focusSubject = rawSubject && SEG.test(rawSubject) ? rawSubject : null;
  const selected = dash.selected;
  const selectedSegs = useMemo(() => new Set(selected.map((s) => s.segment)), [selected]);
  const max = dash.max_subjects ?? overview?.pattern?.max_subjects ?? null;
  const [editing, setEditing] = useState(selected.length === 0 || Boolean(focusSubject && !selectedSegs.has(focusSubject)));
  const [active, setActive] = useState<string | null>(() => (focusSubject && selectedSegs.has(focusSubject) ? focusSubject : (selected[0]?.segment ?? null)));
  const pickerRef = useRef<HTMLElement>(null);
  const subjectsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focusSubject) return;
    const el = selectedSegs.has(focusSubject) ? subjectsRef.current : pickerRef.current;
    el?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [focusSubject, selectedSegs]);

  const openPicker = () => {
    setEditing(true);
    requestAnimationFrame(() => pickerRef.current?.scrollIntoView({ block: "start" }));
  };

  const myMocks = (mocks ?? []).filter((m) => selectedSegs.has(m.subject.segment));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <UpdatesCard track="cuet" newcomer={dash.totals.attempted === 0} />
      {/* Header + summary */}
      <header className="pt-10 sm:pt-14 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="eyebrow">Your {CUET_NAME} practice</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">{CUET_NAME}</h1>
          {selected.length > 0 && (
            <p className="mt-3 text-lg text-fg-muted">
              {selected.length} subject{selected.length === 1 ? "" : "s"} <span aria-hidden>·</span>{" "}
              <span className="tabular-nums">{dash.totals.attempted}</span> questions answered <span aria-hidden>·</span> accuracy{" "}
              <span className="tabular-nums">{formatPct(dash.totals.accuracy)}</span> <span aria-hidden>·</span>{" "}
              <span className="tabular-nums">{dash.totals.mocks_completed}</span> mock{dash.totals.mocks_completed === 1 ? "" : "s"} done
            </p>
          )}
        </div>
        {selected.length > 0 && !editing && (
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/plan/?exam=cuet&subjects=${encodeURIComponent(selected.map((s) => s.segment).join(","))}`} variant="secondary">
              <Icon name="list" className="size-4" />
              Study plan
            </ButtonLink>
            <Button variant="secondary" onClick={openPicker}>
              <Icon name="pencil" className="size-4" />
              Edit subjects
            </Button>
          </div>
        )}
      </header>

      {!editing && <NextStep dash={dash} onSelect={openPicker} />}
      {!editing && s?.user && (
        <div className="mt-8">
          <LevelStrip s={s} />
        </div>
      )}
      {!editing && <ReferFriendsCard className="mt-8" />}

      {editing && (
        <section ref={pickerRef} aria-labelledby="pick-h" className="scroll-mt-20">
          <SubjectPicker
            overview={overview}
            initial={selected.length ? selected.map((s) => s.segment) : readCombo()}
            focus={focusSubject}
            max={max}
            canCancel={selected.length > 0}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              reload();
            }}
          />
        </section>
      )}

      {selected.length > 0 && (
        <section ref={subjectsRef} aria-labelledby="subjects-h" className="mt-12 scroll-mt-20">
          <h2 id="subjects-h" className="text-2xl font-semibold">
            Your subjects
          </h2>
          <ul className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
            {selected.map((s) => (
              <li key={s.segment} className="w-[78%] shrink-0 sm:w-auto">
                <SubjectCard s={s} active={active === s.segment} onClick={() => setActive(s.segment)} />
              </li>
            ))}
          </ul>
          {active && (
            <SubjectPanel
              key={active}
              segment={active}
              stats={selected.find((s) => s.segment === active) ?? null}
              mocks={(mocks ?? []).filter((m) => m.subject.segment === active)}
            />
          )}
        </section>
      )}

      {selected.length > 0 && <ReviewSection />}

      {(dash.weak_units.length > 0 || dash.recent.length > 0) && (
        <div id="progress" className="mt-12 grid scroll-mt-20 gap-10 lg:grid-cols-2">
          {dash.weak_units.length > 0 && <WeakUnits dash={dash} />}
          {dash.recent.length > 0 && <Recent dash={dash} />}
        </div>
      )}

      {selected.length > 0 && (
        <section aria-labelledby="mocks-h" className="mt-12">
          <h2 id="mocks-h" className="text-2xl font-semibold">
            Mock tests
          </h2>
          {mocks === null ? (
            <p className="mt-3 text-fg-muted">We couldn&rsquo;t load mock tests just now. Reload the page to try again.</p>
          ) : myMocks.length === 0 ? (
            <p className="mt-3 max-w-2xl text-fg-muted">
              No mock tests are published for your subjects yet. Each mock is built only from verified questions, so they appear here as subjects fill up.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {myMocks.map((m) => (
                <li key={m.slug}>
                  <MockCard m={m} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------------------------------------- next step

function NextStep({ dash, onSelect }: { dash: CuetDashboard; onSelect: () => void }) {
  const n = dash.next;
  const seg = n.subject?.segment;
  const stats = seg ? dash.selected.find((s) => s.segment === seg) : undefined;
  const noQuestions = stats ? stats.published_questions === 0 : false;
  let action: React.ReactNode;
  let title: string;
  switch (n.kind) {
    case "SELECT_SUBJECTS":
      title = "Choose your CUET UG subjects";
      action = (
        <Button size="lg" onClick={onSelect}>
          Choose subjects
        </Button>
      );
      break;
    case "PRACTICE_UNIT":
      title = n.unit ? `Practise ${n.unit.name}` : `Practise ${n.subject?.name ?? "a unit"}`;
      action =
        seg && n.unit ? (
          <ButtonLink size="lg" href={`${CUET_ROUTES.practice}?subject=${encodeURIComponent(seg)}&unit=${encodeURIComponent(n.unit.slug)}`}>
            Start practice <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
        ) : null;
      break;
    case "START_SUBJECT":
      title = n.subject ? `Start ${n.subject.name}` : "Start a subject";
      action =
        seg && !noQuestions ? (
          <ButtonLink size="lg" href={`${CUET_ROUTES.practice}?subject=${encodeURIComponent(seg)}`}>
            Start practice <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
        ) : seg ? (
          <ButtonLink size="lg" variant="secondary" href={CUET_ROUTES.subject(seg)}>
            Read the syllabus
          </ButtonLink>
        ) : null;
      break;
    case "TAKE_MOCK":
      title = "Take a timed mock test";
      action = n.mock_slug ? (
        <ButtonLink size="lg" href={CUET_ROUTES.mock(n.mock_slug)}>
          Open the mock <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      ) : null;
      break;
    default:
      title = "Explore CUET UG subjects";
      action = (
        <ButtonLink size="lg" variant="secondary" href={CUET_ROUTES.landing}>
          Browse subjects and syllabi
        </ButtonLink>
      );
  }
  return (
    <section aria-labelledby="next-h" data-tour="next-action" className="surface relative mt-8 overflow-hidden p-6 sm:p-8">
      <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_100%_0%,black,transparent_55%)]" />
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0 max-w-2xl">
          <p className="eyebrow">Next step</p>
          <h2 id="next-h" className="mt-2 text-2xl font-semibold sm:text-3xl">
            {title}
          </h2>
          <p className="mt-2 text-fg-muted">{n.reason}</p>
        </div>
        {action}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------------------ picker

type CatFilter = "ALL" | CuetCategory;

function SubjectPicker({
  overview,
  initial,
  focus,
  max,
  canCancel,
  onCancel,
  onSaved,
}: {
  overview: CuetOverview | null;
  initial: string[];
  focus: string | null;
  max: number | null;
  canCancel: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const limit = max ?? 20;
  const all = overview?.subjects ?? [];
  const known = new Set(all.map((s) => s.segment));
  const [chosen, setChosen] = useState<string[]>(() => {
    const base = initial.filter((s) => known.size === 0 || known.has(s));
    return focus && known.has(focus) && !base.includes(focus) && base.length < limit ? [...base, focus] : base;
  });
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<CatFilter>("ALL");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!overview) {
    return (
      <div role="alert" className="mt-8 rounded-2xl border border-line p-6">
        <h2 id="pick-h" className="text-xl font-semibold">
          Choose your subjects
        </h2>
        <p className="mt-2 text-fg-muted">We couldn&rsquo;t load the subject list. Check your connection and reload the page.</p>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const list = all
    .filter((s) => cat === "ALL" || s.category === cat)
    .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.official_code ?? "").includes(q))
    .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name));
  const full = chosen.length >= limit;
  const toggle = (seg: string) => setChosen((c) => (c.includes(seg) ? c.filter((x) => x !== seg) : c.length >= limit ? c : [...c, seg]));
  const focusBlocked = focus && known.has(focus) && !chosen.includes(focus) && full;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await setCuetSubjects(chosen);
      onSaved();
    } catch (e) {
      setError(isApiError(e) && e.status === 400 ? e.message || "That selection isn't allowed." : describeError(e).body);
      setSaving(false);
    }
  };

  return (
    <div className="mt-8 rounded-2xl border border-line-strong p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="pick-h" className="text-2xl font-semibold">
            Choose your subjects
          </h2>
          <p className="mt-2 text-fg-muted">
            Pick the subjects you are preparing{max ? `, up to ${max}` : ""}. You can change them any time.
          </p>
        </div>
        <p aria-live="polite" className={cn("rounded-full border px-3 py-1 text-sm font-medium tabular-nums", full ? "border-fg" : "border-line-strong text-fg-soft")}>
          {chosen.length} of {max ?? "any"} selected
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search subjects by name or NTA code</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or NTA code" className={inputClass("pl-3")} />
        </label>
        <Segmented<CatFilter>
          label="Category"
          value={cat}
          onChange={setCat}
          options={[{ id: "ALL", label: "All" }, ...CATEGORY_ORDER.map((c) => ({ id: c, label: c === "GENERAL" ? "General Aptitude" : CATEGORY[c].plural }))]}
        />
      </div>

      {full && <p className="mt-4 text-sm text-fg-muted">You have chosen the maximum. Remove a subject to pick another.</p>}
      {focusBlocked && <p className="mt-2 text-sm text-review">To add the highlighted subject, remove one of your current choices first.</p>}

      {list.length === 0 ? (
        <p className="mt-6 text-fg-muted">No subjects match &ldquo;{query}&rdquo;.</p>
      ) : (
        <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <li key={s.segment}>
              <PickRow s={s} checked={chosen.includes(s.segment)} disabled={!chosen.includes(s.segment) && full} highlight={s.segment === focus} onToggle={() => toggle(s.segment)} />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 max-w-3xl rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-fg-soft">
        <Icon name="info" className="mr-1.5 inline size-4 align-[-3px] text-fg-muted" />
        {SELECTION_DISCLAIMER}
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-bad">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={() => void save()} disabled={saving || chosen.length === 0}>
          {saving ? "Saving…" : "Save subjects"}
        </Button>
        {canCancel && (
          <Button size="lg" variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

function PickRow({ s, checked, disabled, highlight, onToggle }: { s: CuetSubjectSummary; checked: boolean; disabled: boolean; highlight: boolean; onToggle: () => void }) {
  const status = CONTENT_STATUS[s.content_status];
  return (
    <label
      className={cn(
        "flex h-full min-h-16 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors",
        checked ? "border-fg bg-surface-2" : "border-line hover:border-line-strong",
        disabled && "cursor-not-allowed opacity-50",
        highlight && "ring-2 ring-review ring-offset-2 ring-offset-bg",
      )}
    >
      <input type="checkbox" checked={checked} disabled={disabled} onChange={onToggle} className="mt-1 size-4 shrink-0 accent-[var(--fg)]" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: subjectAccent(s.segment, s.category) }} />
          <span className="font-medium">{s.name}</span>
        </span>
        <span className="mt-1 block text-xs text-fg-muted">
          {s.official_code ? `NTA ${s.official_code}` : "No NTA code"} <span aria-hidden>·</span> {CATEGORY[s.category].label}
        </span>
        <span className="mt-1 block text-xs" style={{ color: status.color }} title={status.long}>
          {status.label}
          {s.published_questions > 0 ? ` · ${s.published_questions} questions` : ""}
        </span>
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------------------------------------- subjects

function SubjectCard({ s, active, onClick }: { s: CuetSubjectStats; active: boolean; onClick: () => void }) {
  const status = CONTENT_STATUS[s.content_status];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn("flex h-full w-full flex-col rounded-xl border p-4 text-left transition-colors", active ? "border-fg bg-surface" : "border-line hover:border-line-strong")}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden className="h-4 w-1 rounded-full" style={{ background: subjectAccent(s.segment, s.category) }} />
        <span className="truncate font-semibold">{s.name}</span>
      </span>
      <span className="mt-1 text-xs" style={{ color: status.color }}>
        {status.label}
      </span>
      <span className="mt-4 flex gap-6 text-sm">
        <span>
          <span className="block text-xs text-fg-muted">Answered</span>
          <span className="font-display text-lg font-semibold tabular-nums">{s.attempted}</span>
        </span>
        <span>
          <span className="block text-xs text-fg-muted">Accuracy</span>
          <span className="font-display text-lg font-semibold tabular-nums">{formatPct(s.accuracy)}</span>
        </span>
      </span>
    </button>
  );
}

function SubjectPanel({ segment, stats, mocks }: { segment: string; stats: CuetSubjectStats | null; mocks: CuetMockSummary[] }) {
  const [detail, setDetail] = useState<CuetSubjectDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [diff, setDiff] = useState<Difficulty>("ANY");
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let live = true;
    cuetSubjectForViewer(segment)
      .then((d) => live && setDetail(d))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [segment, nonce]);

  if (error) {
    return (
      <div role="alert" className="mt-6 rounded-2xl border border-line p-6">
        <p className="font-medium">{describeError(error, "this subject").title}</p>
        <Button
          className="mt-4"
          variant="secondary"
          onClick={() => {
            setError(null);
            setNonce((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="mt-6 space-y-3 rounded-2xl border border-line p-6" aria-busy="true" aria-label="Loading units">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  }

  const hasQuestions = detail.published_questions > 0;
  const diffParam = diff === "ANY" ? "" : `&difficulty=${diff}`;
  const practiceHref = (unit?: string, topic?: string) =>
    `${CUET_ROUTES.practice}?subject=${encodeURIComponent(segment)}${unit ? `&unit=${encodeURIComponent(unit)}` : ""}${topic ? `&topic=${encodeURIComponent(topic)}` : ""}${diffParam}`;
  const openMock = mocks.find((m) => !m.locked) ?? mocks[0] ?? null;
  const accent = subjectAccent(detail.segment, detail.category);
  const status = CONTENT_STATUS[detail.content_status];
  const diffCount = diff === "ANY" ? detail.published_questions : detail.difficulty_counts[diff];
  const noneMsg = `No verified ${detail.name} questions are published yet. ${status.long}`;

  return (
    <div className="mt-6 rounded-2xl border border-line">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold" style={{ color: accent }}>
            {detail.name}
          </h3>
          <p className="mt-1 text-sm text-fg-muted">
            {detail.official_code ? `NTA ${detail.official_code} · ` : ""}
            {CATEGORY[detail.category].label} <span aria-hidden>·</span> {detail.published_questions} verified question{detail.published_questions === 1 ? "" : "s"}
            {stats ? ` · ${stats.attempted} answered` : ""}
          </p>
          {detail.syllabus?.provisional && <p className="mt-2 max-w-2xl text-xs text-fg-muted">{provisionalNote(detail.syllabus.official_year, detail.syllabus.target_year)}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {hasQuestions ? (
            <ButtonLink href={practiceHref()} variant="secondary">
              Practise whole subject
            </ButtonLink>
          ) : null}
          {openMock && !openMock.locked ? (
            <ButtonLink href={CUET_ROUTES.mock(openMock.slug)}>Take mock</ButtonLink>
          ) : openMock?.locked ? (
            <ButtonLink href={CUET_ROUTES.mock(openMock.slug)} variant="plus">
              Take mock (Plus)
            </ButtonLink>
          ) : (
            <Button disabled aria-describedby={`nomock-${segment}`}>
              Take mock
            </Button>
          )}
        </div>
      </div>
      {!openMock && (
        <p id={`nomock-${segment}`} className="border-b border-line px-5 py-3 text-xs text-fg-muted sm:px-6">
          No mock test is published for {detail.name} yet.
        </p>
      )}

      {!hasQuestions && (
        <p id={`noq-${segment}`} className="border-b border-line px-5 py-3 text-sm text-fg-muted sm:px-6">
          {noneMsg}{" "}
          <Link href={CUET_ROUTES.subject(segment)} className="underline underline-offset-4 hover:text-fg">
            Read the syllabus
          </Link>
        </p>
      )}

      {hasQuestions && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 sm:px-6">
          <span className="text-sm text-fg-muted">Difficulty</span>
          <Segmented<Difficulty>
            label="Difficulty"
            value={diff}
            onChange={setDiff}
            options={[
              { id: "ANY", label: "Any" },
              { id: "EASY", label: `Easy ${detail.difficulty_counts.EASY}` },
              { id: "MEDIUM", label: `Medium ${detail.difficulty_counts.MEDIUM}` },
              { id: "HARD", label: `Hard ${detail.difficulty_counts.HARD}` },
            ]}
          />
          {diffCount === 0 && <span className="text-xs text-review">No questions at this level yet.</span>}
        </div>
      )}

      {detail.units.length === 0 ? (
        <p className="p-6 text-fg-muted">The syllabus for this subject hasn&rsquo;t been added yet.</p>
      ) : (
        <ol className="divide-y divide-line">
          {detail.units.map((u) => {
            const can = u.published_questions > 0 && diffCount > 0;
            const reasonId = `u-${u.segment}-why`;
            return (
              <li key={u.slug} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {u.unit_number !== null && <span className="mr-2 tabular-nums text-fg-muted">Unit {u.unit_number}</span>}
                    {u.name}
                  </p>
                  <p id={reasonId} className="text-xs text-fg-muted">
                    {u.published_questions > 0 ? `${u.published_questions} question${u.published_questions === 1 ? "" : "s"}` : "No questions yet"}
                    {u.topics.length ? ` · ${u.topics.length} topic${u.topics.length === 1 ? "" : "s"}` : ""}
                  </p>
                </div>
                {can ? (
                  <ButtonLink href={practiceHref(u.slug)} size="sm" variant="secondary" className="max-sm:h-11">
                    Practise this unit
                  </ButtonLink>
                ) : (
                  <Button size="sm" variant="secondary" disabled aria-describedby={reasonId} className="max-sm:h-11">
                    Practise this unit
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function MockCard({ m }: { m: CuetMockSummary }) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-line p-4">
      <p className="text-xs text-fg-muted">{m.subject.name}</p>
      <p className="mt-1 font-semibold">{m.title}</p>
      <p className="mt-1 text-sm text-fg-muted">
        {m.question_count} questions <span aria-hidden>·</span> {m.duration_min} min <span aria-hidden>·</span> max {formatScore(m.max_score)}
      </p>
      <div className="mt-4 flex items-center gap-3">
        <ButtonLink href={CUET_ROUTES.mock(m.slug)} size="sm" variant={m.locked ? "plus" : "primary"} className="max-sm:h-11">
          {m.locked ? "Tabby Plus" : "Take mock"}
        </ButtonLink>
        {m.locked && <span className="text-xs text-fg-muted">Needs an active Plus pass</span>}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------------------------------------- review

function ReviewSection() {
  const router = useRouter();
  const [busy, setBusy] = useState<"MISTAKES" | "BOOKMARKS" | null>(null);
  const [msg, setMsg] = useState<{ kind: "MISTAKES" | "BOOKMARKS"; text: string; error: boolean } | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const locked = useEntitlements().tier === "FREE";
  const start = async (kind: "MISTAKES" | "BOOKMARKS") => {
    if (kind === "MISTAKES" && locked) return setUpgrade(true); // the API refuses it either way
    setBusy(kind);
    setMsg(null);
    try {
      const s = await startCuetReview(kind, newUuid());
      router.push(`${CUET_ROUTES.practice}?session=${s.session.id}`);
    } catch (e) {
      if (plusFeatureOf(e) === "mistake_notebook") {
        setBusy(null);
        return setUpgrade(true);
      }
      const empty = errorReason(e) === "NO_QUESTIONS" || (isApiError(e) && e.status === 422);
      setMsg({
        kind,
        error: !empty,
        text: empty
          ? kind === "MISTAKES"
            ? "No CUET mistakes to review yet. Questions you answer incorrectly collect here automatically."
            : "No CUET bookmarks yet. Bookmark questions while you practise to come back to them."
          : describeError(e).title,
      });
      setBusy(null);
    }
  };
  return (
    <section id="review" aria-labelledby="review-h" className="mt-12 scroll-mt-20">
      <h2 id="review-h" className="text-2xl font-semibold">
        Review
      </h2>
      <p className="mt-1 text-fg-muted">Re-practise CUET questions you got wrong or saved. Your JEE/NEET notebook is kept separate.</p>
      {locked && (
        <div className="plus-tint mt-4 rounded-xl border border-line bg-surface p-4 text-sm">
          <PlusBadge className="mr-2 align-middle" />
          Questions you got wrong are saved. Practising them again is part of Plus. Bookmarks stay free.
        </div>
      )}
      <UpgradeDialog feature={upgrade ? "mistake_notebook" : null} onClose={() => setUpgrade(false)} />
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => void start("MISTAKES")} disabled={busy !== null}>
          {locked ? <PixelIcon name="lock" className="size-4 text-plus" /> : <Icon name="rotate" className="size-4" />}
          {busy === "MISTAKES" ? "Starting…" : "Practise my mistakes"}
        </Button>
        <Button variant="secondary" onClick={() => void start("BOOKMARKS")} disabled={busy !== null}>
          <Icon name="bookmark" className="size-4" />
          {busy === "BOOKMARKS" ? "Starting…" : "Practise my bookmarks"}
        </Button>
      </div>
      <p role={msg?.error ? "alert" : "status"} className={cn("mt-3 text-sm", msg?.error ? "text-bad" : "text-fg-muted")}>
        {msg?.text ?? ""}
      </p>
    </section>
  );
}

// -------------------------------------------------------------------------------------------------- weak + recent

function WeakUnits({ dash }: { dash: CuetDashboard }) {
  return (
    <section aria-labelledby="weak-h">
      <h2 id="weak-h" className="text-2xl font-semibold">
        Units to strengthen
      </h2>
      <p className="mt-1 text-sm text-fg-muted">Lowest accuracy among units you have practised.</p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {dash.weak_units.slice(0, 5).map((w) => (
          <li key={`${w.subject.segment}-${w.unit.slug}`}>
            <Link
              href={`${CUET_ROUTES.practice}?subject=${encodeURIComponent(w.subject.segment)}&unit=${encodeURIComponent(w.unit.slug)}`}
              className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{w.unit.name}</span>
                <span className="block text-xs text-fg-muted">
                  {w.subject.name} <span aria-hidden>·</span> {w.attempted} answered
                </span>
              </span>
              <span className="tabular-nums text-sm text-review">{formatPct(w.accuracy)}</span>
              <Icon name="chevronRight" className="size-4 text-fg-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Recent({ dash }: { dash: CuetDashboard }) {
  return (
    <section aria-labelledby="recent-h">
      <h2 id="recent-h" className="text-2xl font-semibold">
        Recent sessions
      </h2>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {dash.recent.slice(0, 6).map((r) => {
          const href =
            r.status !== "ACTIVE"
              ? CUET_ROUTES.results(r.session_id)
              : r.kind === "MOCK" && r.mock_slug
                ? CUET_ROUTES.mock(r.mock_slug)
                : r.kind === "PRACTICE"
                  ? `${CUET_ROUTES.practice}?session=${r.session_id}`
                  : CUET_ROUTES.results(r.session_id);
          return (
            <li key={r.session_id}>
              <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block text-xs text-fg-muted">
                    {r.kind === "MOCK" ? "Mock" : "Practice"} <span aria-hidden>·</span>{" "}
                    {new Date(r.started_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} <span aria-hidden>·</span>{" "}
                    {r.status === "ACTIVE" ? "in progress" : r.status === "ABANDONED" ? "left unfinished" : `${r.correct}/${r.total} correct`}
                  </span>
                </span>
                <span className="text-right text-sm tabular-nums">
                  {formatScore(r.score)}
                  {r.max_score !== null && <span className="text-fg-muted">/{formatScore(r.max_score)}</span>}
                </span>
                <Icon name="chevronRight" className="size-4 text-fg-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
