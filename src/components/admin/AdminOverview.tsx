"use client";
/**
 * Admin command centre (/admin/): growth, sign-ins, engagement, revenue, content, API health and activity.
 * Data (all ADMIN-only on the API, aggregates only): /admin/metrics, /admin/insights, /admin/limits, /admin/traffic,
 * /admin/search, /admin/ads, /admin/activity, plus the public /health check. Read-only: nothing on this page changes data except
 * Sign out, which ends this browser's session with the app's normal sign-out.
 * State lives in the URL (?tab=&range=&staff=) so a view can be bookmarked or shared with another admin.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AdminAds, AdminInsights, AdminLimits, AdminMetrics, AdminRange, AdminSearch, AdminTraffic } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { Icon } from "@/components/ui/Icon";
import { ago, istTime } from "@/lib/admin/overview";
import { adminAds, adminInsights, adminLimits, adminMetrics, adminSearch, adminTraffic, apiHealth, type ApiHealth } from "@/lib/api/admin";
import { apiEnabled } from "@/lib/api/env";
import { isApiError } from "@/lib/api/errors";
import { me } from "@/lib/api/student";
import { cn } from "@/lib/cn";
import { signOut, useAuthStatus } from "@/lib/session/store";
import { ReferralsTab } from "./ReferralsAdmin";
import { ActivityTab, ContentTab, EngagementTab, OverviewTab, RevenueTab, SystemTab, UsersTab, type Data } from "./AdminSections";

type Access = "checking" | "ok" | "denied" | "signedOut" | "mock";

function useAdminAccess(): Access {
  const { status } = useAuthStatus();
  const [role, setRole] = useState<"ok" | "denied" | null>(null);
  const ready = apiEnabled() && status === "ready";
  useEffect(() => {
    if (!ready) return;
    let live = true;
    me()
      .then((u) => live && setRole(u.roles.includes("ADMIN") ? "ok" : "denied"))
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

export function AdminOverview() {
  const access = useAdminAccess();
  if (access === "checking") return <p className="py-16 text-center text-fg-muted">Checking access…</p>;
  if (access === "mock") return <Notice title="Needs the live API">The admin dashboard reads the real database, so it is not available on mock data.</Notice>;
  if (access === "signedOut")
    return (
      <Notice title="Sign in to continue">
        <Link className="underline" href="/login/?next=%2Fadmin%2F">
          Log in
        </Link>{" "}
        with an admin account.
      </Notice>
    );
  if (access === "denied")
    return (
      <Notice title="No access">
        This page is for admins. The server enforces this too.
        <SignOutButton className="mx-auto mt-4" />
      </Notice>
    );
  return <Dashboard />;
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="mx-auto mt-16 max-w-lg p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div className="mt-2 text-fg-muted">{children}</div>
    </Card>
  );
}

/** Ends the session with the app's normal sign-out (Supabase sign-out + local drafts cleared), then leaves /admin/. */
function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      className={cn("flex", className)}
      disabled={busy}
      aria-busy={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await signOut();
        } finally {
          router.replace("/login/");
        }
      }}
    >
      <Icon name="logout" className="size-4" />
      {busy ? "Signing out…" : "Sign out"}
    </Button>
  );
}

export const TABS = [
  { key: "overview", label: "Overview" },
  { key: "users", label: "Users & growth" },
  { key: "engagement", label: "Engagement" },
  { key: "revenue", label: "Revenue" },
  { key: "content", label: "Content & support" },
  { key: "system", label: "System & API" },
  { key: "activity", label: "Activity" },
  { key: "referrals", label: "Referrals" },
] as const;
type TabKey = (typeof TABS)[number]["key"];
const RANGES: { key: AdminRange; label: string }[] = [
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "all", label: "All time" },
];

type Loaded<T> = { value: T | null; error: string | null };
const empty = <T,>(): Loaded<T> => ({ value: null, error: null });
const errText = (e: unknown, what: string) => (isApiError(e) ? `${what}: ${e.message}` : `Could not load ${what.toLowerCase()}.`);

function Dashboard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = (TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "overview") as TabKey;
  const range = (RANGES.some((r) => r.key === params.get("range")) ? params.get("range") : "30d") as AdminRange;
  const excludeStaff = params.get("staff") === "exclude";

  const setParam = useCallback(
    (k: string, v: string | null) => {
      const p = new URLSearchParams(params.toString());
      if (v === null) p.delete(k);
      else p.set(k, v);
      router.replace(`${pathname}?${p.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [metrics, setMetrics] = useState<Loaded<AdminMetrics>>(empty);
  const [insights, setInsights] = useState<Loaded<AdminInsights>>(empty);
  const [limits, setLimits] = useState<Loaded<AdminLimits>>(empty);
  const [traffic, setTraffic] = useState<Loaded<AdminTraffic>>(empty);
  const [search, setSearch] = useState<Loaded<AdminSearch>>(empty);
  const [ads, setAds] = useState<Loaded<AdminAds>>(empty);
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Everything except insights: loads once and on Refresh.
  useEffect(() => {
    let live = true;
    void Promise.allSettled([adminMetrics(), apiHealth(), adminLimits(), adminSearch(), adminTraffic(), adminAds()]).then(([m, h, l, s, t, a]) => {
      if (!live) return;
      setMetrics(m.status === "fulfilled" ? { value: m.value, error: null } : { value: null, error: errText(m.reason, "Metrics") });
      setHealth(h.status === "fulfilled" ? h.value : null);
      setLimits(l.status === "fulfilled" ? { value: l.value, error: null } : { value: null, error: errText(l.reason, "Service limits") });
      setSearch(s.status === "fulfilled" ? { value: s.value, error: null } : { value: null, error: errText(s.reason, "Google Search") });
      setTraffic(t.status === "fulfilled" ? { value: t.value, error: null } : { value: null, error: errText(t.reason, "Traffic") });
      setAds(a.status === "fulfilled" ? { value: a.value, error: null } : { value: null, error: errText(a.reason, "Ad revenue") });
    });
    return () => {
      live = false;
    };
  }, [tick]);

  // Insights follow the range and the staff switch. "Loading" = the last finished request is not the current one.
  const key = `${range}|${excludeStaff}|${tick}`;
  const loading = doneKey !== key;
  useEffect(() => {
    let live = true;
    adminInsights(range, excludeStaff)
      .then((v) => {
        if (!live) return;
        setInsights({ value: v, error: null });
        setLoadedAt(new Date().toISOString());
      })
      .catch((e) => live && setInsights((prev) => ({ value: prev.value, error: errText(e, "Insights") })))
      .finally(() => live && setDoneKey(`${range}|${excludeStaff}|${tick}`));
    return () => {
      live = false;
    };
  }, [range, excludeStaff, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const data: Data = { metrics, insights, limits, traffic, search, ads, health, range, excludeStaff, loadedAt, refresh, go: (t: string) => setParam("tab", t === "overview" ? null : t) };
  const rangeMatters = tab !== "content" && tab !== "system" && tab !== "activity";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight">Admin</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {loadedAt ? (
              <>
                Last refreshed {istTime(loadedAt)} ({ago(loadedAt)}) · India time (IST) · totals only; report senders’ emails appear under Content & support
              </>
            ) : (
              "Loading the dashboard…"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/questions/" className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm hover:border-fg hover:bg-surface-2">
            Question classification
          </Link>
          <Link href="/admin/cuet/" className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm hover:border-fg hover:bg-surface-2">
            CUET UG
          </Link>
          <Button variant="secondary" size="sm" onClick={refresh} disabled={loading} aria-busy={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
          <SignOutButton />
        </div>
      </header>

      <div className={cn("mt-5 flex flex-wrap items-center gap-x-5 gap-y-3", !rangeMatters && "opacity-50")} aria-disabled={!rangeMatters || undefined}>
        <div role="radiogroup" aria-label="Date range" className="inline-flex rounded-md border border-line p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              role="radio"
              aria-checked={range === r.key}
              disabled={!rangeMatters}
              onClick={() => setParam("range", r.key === "30d" ? null : r.key)}
              className={cn("rounded px-2.5 py-1 text-sm", range === r.key ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
            >
              {r.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-fg-soft">
          <input type="checkbox" className="size-4 accent-[var(--fg)]" checked={excludeStaff} onChange={(e) => setParam("staff", e.target.checked ? "exclude" : null)} />
          Hide staff and test accounts
        </label>
        <span className="text-sm text-fg-subtle">{rangeMatters ? "The range applies to period figures and charts; “today” cards always compare with yesterday." : "This tab doesn't use the date range."}</span>
      </div>
      <div className="mt-4 border-b border-line">
        <nav aria-label="Dashboard sections" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setParam("tab", t.key === "overview" ? null : t.key)}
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

      {insights.error && (
        <Card className="mt-4 border-bad/50 p-4 text-sm" role="alert">
          {insights.error} {insights.value && "Showing the last numbers that loaded."}
        </Card>
      )}

      <div className="mt-6" aria-busy={loading}>
        {tab === "overview" && <OverviewTab d={data} />}
        {tab === "users" && <UsersTab d={data} />}
        {tab === "engagement" && <EngagementTab d={data} />}
        {tab === "revenue" && <RevenueTab d={data} />}
        {tab === "content" && <ContentTab d={data} />}
        {tab === "system" && <SystemTab d={data} />}
        {tab === "activity" && <ActivityTab d={data} />}
        {tab === "referrals" && <ReferralsTab />}
      </div>
    </div>
  );
}
