"use client";
/**
 * CUET UG admin (/admin/cuet/). Reads need REVIEWER or ADMIN, writes need ADMIN: the API enforces both (403 otherwise);
 * the role check here only decides what to show. The overview (with the subject registry) loads once and feeds every tab.
 * State in the URL: ?tab=.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { CuetAdminOverview } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { adminCuetOverview } from "@/lib/api/cuet";
import { apiEnabled } from "@/lib/api/env";
import { me } from "@/lib/api/student";
import { cn } from "@/lib/cn";
import { useAuthStatus } from "@/lib/session/store";
import { OverviewTab } from "./OverviewTab";
import { SubjectsTab } from "./SubjectsTab";
import { SyllabusTab } from "./SyllabusTab";
import { QuestionsTab } from "./QuestionsTab";
import { MocksTab } from "./MocksTab";
import { ReviewTab } from "./ReviewTab";
import { ErrorBox, errText, fmtDate } from "./ui";

type Access = "checking" | "admin" | "reviewer" | "denied" | "signedOut" | "mock";

function useAccess(): Access {
  const { status } = useAuthStatus();
  const [role, setRole] = useState<"admin" | "reviewer" | "denied" | null>(null);
  const ready = apiEnabled() && status === "ready";
  useEffect(() => {
    if (!ready) return;
    let live = true;
    me()
      .then((u) => live && setRole(u.roles.includes("ADMIN") ? "admin" : u.roles.includes("REVIEWER") ? "reviewer" : "denied"))
      .catch(() => live && setRole("denied"));
    return () => {
      live = false;
    };
  }, [ready]);
  if (!apiEnabled()) return "mock";
  if (status === "loading") return "checking";
  if (status !== "ready") return "signedOut";
  return role ?? "checking";
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="mx-auto mt-16 max-w-lg p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div className="mt-2 text-fg-muted">{children}</div>
    </Card>
  );
}

export function CuetAdmin() {
  const access = useAccess();
  if (access === "checking") return <p className="py-16 text-center text-fg-muted">Checking access…</p>;
  if (access === "mock") return <Notice title="Needs the live API">CUET admin reads and edits the real database, so it is not available on mock data.</Notice>;
  if (access === "signedOut")
    return (
      <Notice title="Sign in to continue">
        <Link className="underline" href="/login/?next=%2Fadmin%2Fcuet%2F">
          Log in
        </Link>{" "}
        with a reviewer or admin account.
      </Notice>
    );
  if (access === "denied") return <Notice title="No access">This page is for reviewers and admins. The server enforces this too.</Notice>;
  return <Console canWrite={access === "admin"} />;
}

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "subjects", label: "Subjects" },
  { key: "syllabus", label: "Syllabus import" },
  { key: "questions", label: "Question import" },
  { key: "review", label: "Review" },
  { key: "mocks", label: "Mock tests" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function Console({ canWrite }: { canWrite: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = (TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview") as TabKey;
  const setTab = useCallback(
    (t: TabKey) => {
      const p = new URLSearchParams(params.toString());
      if (t === "overview") p.delete("tab");
      else p.set("tab", t);
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const [data, setData] = useState<CuetAdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneTick, setDoneTick] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const loading = doneTick !== tick;
  useEffect(() => {
    let live = true;
    adminCuetOverview()
      .then((d) => {
        if (!live) return;
        setData(d);
        setError(null);
      })
      .catch((e) => live && setError(errText(e, "Could not load CUET admin data")))
      .finally(() => live && setDoneTick(tick));
    return () => {
      live = false;
    };
  }, [tick]);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight">CUET UG admin</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {data ? `Last refreshed ${fmtDate(data.generated_at)} IST · aggregates only` : "Loading…"}
            {!canWrite && " · read-only (writes need the ADMIN role)"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/" className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm hover:border-fg hover:bg-surface-2">
            Admin home
          </Link>
          <Link
            href="/admin/cuet/?tab=review"
            className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm hover:border-fg hover:bg-surface-2"
          >
            Review drafts
          </Link>
          <Button variant="secondary" size="sm" onClick={refresh} disabled={loading} aria-busy={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </header>

      <div className="mt-4 border-b border-line">
        <nav aria-label="CUET admin sections" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                tab === t.key ? "border-fg text-fg" : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBox>
            {error} {data && "Showing the last numbers that loaded."}
          </ErrorBox>
        </div>
      )}

      <div className="mt-6" aria-busy={loading}>
        {tab === "mocks" ? (
          <MocksTab subjects={data?.subjects ?? []} canWrite={canWrite} onChanged={refresh} />
        ) : !data ? (
          loading ? <p className="py-10 text-center text-fg-muted">Loading CUET data…</p> : null
        ) : tab === "review" ? (
          <ReviewTab subjects={data.subjects} canWrite={canWrite} />
        ) : tab === "overview" ? (
          <OverviewTab data={data} />
        ) : tab === "subjects" ? (
          <SubjectsTab subjects={data.subjects} canWrite={canWrite} onChanged={refresh} />
        ) : tab === "syllabus" ? (
          <SyllabusTab subjects={data.subjects} canWrite={canWrite} onChanged={refresh} />
        ) : (
          <QuestionsTab subjects={data.subjects} canWrite={canWrite} onChanged={refresh} />
        )}
      </div>
    </div>
  );
}
