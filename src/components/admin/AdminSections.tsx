"use client";
/**
 * The admin dashboard's tabs. Every number comes from an API response; when the platform does not record something,
 * the tab says so with an "unavailable" card instead of showing a guess. Definitions sit next to each metric.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AdminActivity, AdminAds, AdminInsights, AdminLimits, AdminMetrics, AdminRange, AdminReports, AdminSearch, AdminTraffic } from "@projectx/contracts";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { ago, alertsFor, bucket, bytes, daysToLimit, fmt, inr, istTime, pct, share, sumBuckets, usageLevel, type Alert } from "@/lib/admin/overview";
import { adminActivity, adminReports, resolveReport, type ApiHealth } from "@/lib/api/admin";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/cn";
import { BarList, CohortTable, Funnel, Kpi, KpiGrid, QuotaMeter, TimeSeries, Unavailable, fmtCompact } from "./Charts";

type Loaded<T> = { value: T | null; error: string | null };
export type Data = {
  metrics: Loaded<AdminMetrics>;
  insights: Loaded<AdminInsights>;
  limits: Loaded<AdminLimits>;
  traffic: Loaded<AdminTraffic>;
  search: Loaded<AdminSearch>;
  ads: Loaded<AdminAds>;
  health: ApiHealth | null;
  range: AdminRange;
  excludeStaff: boolean;
  loadedAt: string | null;
  go: (tab: string) => void;
  refresh: () => void;
};

const C = { primary: "var(--fg)", blue: "var(--info)", green: "var(--ok)", orange: "var(--review)", red: "var(--bad)", pink: "var(--plus)" };
const RANGE_TEXT: Record<AdminRange, string> = { "7d": "last 7 days", "30d": "last 30 days", "90d": "last 90 days", all: "all time" };
const RANGE_IN: Record<AdminRange, string> = { "7d": "in the last 7 days", "30d": "in the last 30 days", "90d": "in the last 90 days", all: "since the first sign-up" };
const RANGE_THE: Record<AdminRange, string> = { "7d": "the last 7 days", "30d": "the last 30 days", "90d": "the last 90 days", all: "all time" };
const PREV_TEXT: Record<AdminRange, string> = { "7d": "previous 7 days", "30d": "previous 30 days", "90d": "previous 90 days", all: "" };
const rupees = (paise: number) => inr(paise);

/* ------------------------------------------------------------------ layout helpers */

function Panel({ title, description, children, className, action }: { title: string; description?: React.ReactNode; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <Card as="section" className={cn("p-5 sm:p-6", className)} aria-label={title}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          {description && <p className="mt-1 max-w-3xl text-sm text-fg-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Stack({ children }: { children: React.ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

function Two({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-8 lg:grid-cols-2">{children}</div>;
}

/** Loading / failed placeholder for one data source. Returns null when the value is ready. */
function Pending({ l, what }: { l: Loaded<unknown>; what: string }) {
  if (l.value) return null;
  if (l.error)
    return (
      <Card className="border-bad/50 p-5 text-sm" role="alert">
        <p className="font-medium">{what} could not load</p>
        <p className="mt-1 text-fg-muted">{l.error} Try Refresh; other sections still work.</p>
      </Card>
    );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label={`Loading ${what}`}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-2" />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ alerts */

function allAlerts(d: Data): Alert[] {
  const out: Alert[] = d.metrics.value ? alertsFor(d.metrics.value, d.health ? d.health.ok : null) : [];
  const l = d.limits.value;
  if (l) {
    const sb = l.supabase;
    for (const [name, used, limit] of [
      ["Supabase database size", sb.db_size_bytes, sb.db_limit_bytes],
      ["Supabase egress (estimate)", sb.read_bytes_est_cycle, sb.egress_limit_bytes],
      ["Supabase monthly active users", sb.mau, sb.mau_limit],
    ] as const) {
      const lv = usageLevel(used, limit);
      if (lv.key !== "normal") out.unshift({ level: "warn", text: `${name}: ${lv.label.toLowerCase()} (${share(used, limit)} of the free plan).` });
    }
  }
  const t = d.traffic.value;
  if (t?.available) {
    for (const s of t.services) {
      if (s.status_7d.s5xx > 0) out.push({ level: s.status_7d.s5xx / Math.max(1, s.requests_7d) > 0.01 ? "warn" : "info", text: `${serviceName(s.name)} returned ${fmt(s.status_7d.s5xx)} server error(s) (5xx) in 7 days.` });
    }
  }
  const i = d.insights.value;
  if (i && i.period.current.failed_orders > 0) out.push({ level: "warn", text: `${fmt(i.period.current.failed_orders)} failed payment(s) ${RANGE_IN[d.range]}.` });
  return out;
}

function Alerts({ d }: { d: Data }) {
  const alerts = allAlerts(d);
  if (!d.metrics.value) return null;
  return (
    <Panel
      title="Needs attention"
      action={
        <Button variant="secondary" size="sm" onClick={() => d.go("content")}>
          Question reports ({fmt(d.metrics.value.support.reports_open)})
        </Button>
      }
    >
      {alerts.length === 0 ? (
        <p className="text-sm text-fg-muted">Nothing needs attention.</p>
      ) : (
        <ul className="space-y-2.5 text-sm">
          {alerts.map((a) => (
            <li key={a.text} className="flex items-start gap-2.5">
              <span className={cn("mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold", a.level === "warn" ? "bg-review/15 text-review" : "bg-surface-3 text-fg-muted")}>
                {a.level === "warn" ? "Check" : "Note"}
              </span>
              <span>{a.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ================================================================== OVERVIEW */

export function OverviewTab({ d }: { d: Data }) {
  const i = d.insights.value;
  const m = d.metrics.value;
  const t = d.traffic.value;
  const api = t?.services.find((s) => s.name === "projectx-api");
  const errRate = api && api.requests_7d ? api.status_7d.s5xx / api.requests_7d : null;
  return (
    <Stack>
      <Alerts d={d} />
      <Pending l={d.insights} what="Platform overview" />
      {i && (
        <>
          <Visits i={i} range={d.range} />
          <section aria-label="Growth" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-muted">Growth</h2>
            <KpiGrid>
              <Kpi size="lg" label="Registered users" value={fmt(i.users.total)} current={i.users.total} previous={d.range === "all" ? null : i.users.total_at_range_start} vs={`start of ${RANGE_TEXT[d.range]}`} hint="All accounts, excluding anonymous ones." />
              <Kpi size="lg" label="Registrations today" value={fmt(i.today.registrations.current)} current={i.today.registrations.current} previous={i.today.registrations.previous} vs="yesterday" hint="New accounts since midnight IST." />
              <Kpi size="lg" label="Registrations, 7 days" value={fmt(i.registrations.d7.current)} current={i.registrations.d7.current} previous={i.registrations.d7.previous} vs="previous 7 days" />
              <Kpi
                size="lg"
                label="Signed in, 7 days"
                value={i.users.signed_in_7d === null ? "—" : fmt(i.users.signed_in_7d)}
                hint={
                  i.users.signed_in_7d === null
                    ? "Sign-in times aren't available from this database."
                    : "Unique accounts that signed in during the last 7 days. Older sign-in history isn't kept, so there's no comparison."
                }
              />
            </KpiGrid>
          </section>
          <section aria-label="Usage" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-muted">Usage</h2>
            <KpiGrid>
              <Kpi label="Daily active (DAU)" value={fmt(i.active.dau.current)} current={i.active.dau.current} previous={i.active.dau.previous} vs="yesterday" hint="Students who answered at least one question today (IST, so far)." />
              <Kpi label="Weekly active (WAU)" value={fmt(i.active.wau.current)} current={i.active.wau.current} previous={i.active.wau.previous} vs="previous 7 days" hint="Unique students answering in the last 7 days." />
              <Kpi label="Monthly active (MAU)" value={fmt(i.active.mau.current)} current={i.active.mau.current} previous={i.active.mau.previous} vs="previous 30 days" hint="Unique students answering in the last 30 days." />
              <Kpi label="Answers today" value={fmt(i.today.attempts.current)} current={i.today.attempts.current} previous={i.today.attempts.previous} vs="yesterday" hint="Answers submitted (not question views)." />
            </KpiGrid>
          </section>
          <section aria-label="Business and health" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-muted">Business and health</h2>
            <KpiGrid>
              <Kpi label="Payments this month" value={rupees(i.revenue.month_paise)} current={i.revenue.month_paise} previous={i.revenue.prev_month_paise} vs="last month" hint="Money captured since the 1st (IST), before refunds." />
              <Kpi
                label="Ad earnings this month"
                value={d.ads.value?.available ? adMoney(d.ads.value.month_to_date.earnings, d.ads.value.currency) : "—"}
                hint={d.ads.value ? (d.ads.value.available ? `AdSense estimate · today ${adMoney(d.ads.value.today.earnings, d.ads.value.currency)}` : "AdSense not connected yet (Revenue tab)") : "Loading…"}
              />
              <Kpi label="Plus right now" value={fmt(i.revenue.plus_active)} hint={`${share(i.revenue.plus_active, i.users.total)} of accounts · ${fmt(i.revenue.paying_users)} have ever paid`} />
              <Kpi
                label="API"
                value={d.health ? (d.health.ok ? "Up" : "Down") : "…"}
                tone={d.health && !d.health.ok ? "bad" : undefined}
                hint={d.health ? `${d.health.status}${d.health.db ? ` · database ${d.health.db}` : ""} · ${d.health.ms} ms from this browser` : "Checking…"}
              />
              <Kpi
                label="API server errors, 7 days"
                value={errRate === null ? "—" : share(api!.status_7d.s5xx, api!.requests_7d)}
                tone={errRate !== null && errRate > 0.01 ? "bad" : undefined}
                hint={api ? `${fmt(api.status_7d.s5xx)} 5xx of ${fmt(api.requests_7d)} requests (Cloud Monitoring)` : t && !t.available ? t.note ?? "Unavailable" : "Loading traffic…"}
              />
            </KpiGrid>
          </section>
          <Card className="p-5 sm:p-6">
            <Two>
              <TimeSeries
                title="Registrations and active students"
                question={`Are new sign-ups turning into people who practise? (${RANGE_TEXT[d.range]})`}
                days={i.daily.map((r) => r.day)}
                series={[
                  { label: "Registrations", values: i.daily.map((r) => r.registrations), color: C.blue },
                  { label: "Active students", values: i.daily.map((r) => r.active_users), color: C.primary, kind: "line" },
                ]}
              />
              <TimeSeries
                title="Answers per day"
                question="How much practice is happening?"
                days={i.daily.map((r) => r.day)}
                summary={`${fmt(i.period.current.attempts)} ${RANGE_IN[d.range]}`}
                series={[{ label: "Answers", values: i.daily.map((r) => r.attempts), color: C.primary }]}
              />
            </Two>
          </Card>
        </>
      )}
      <Panel title="Latest activity" action={<Button variant="ghost" size="sm" onClick={() => d.go("activity")}>See all activity</Button>}>
        <ActivityFeed excludeStaff={d.excludeStaff} pageSize={6} paged={false} />
      </Panel>
      {m && (
        <p className="text-sm text-fg-muted">
          Database {bytes(m.database.size_bytes)} · last migration {m.database.last_migration ?? "—"} · {i?.excluded_accounts ? `${fmt(i.excluded_accounts)} staff/test account(s) hidden` : "all accounts counted"}
        </p>
      )}
    </Stack>
  );
}

const SECTION_LABEL: Record<string, string> = {
  home: "Home page",
  jee: "JEE",
  neet: "NEET",
  cuet: "CUET UG",
  exams: "Entrance exams page",
  questions: "Practice hub",
  study_plans: "Study plans page",
  pricing: "Pricing",
  resources: "Guides",
  about: "About",
  dashboard: "Student home",
  practice: "Practice player",
  plan: "Study plan",
  tests: "Tests",
  cbt: "CBT",
  results: "Results",
  login: "Log in",
  signup: "Sign up",
  other: "Other pages",
};

/**
 * Site visits per day next to registrations: sign-ups alone hide how many people arrive. From the anonymous daily
 * counters (no person behind a number), so the staff/test filter cannot apply and the numbers are a floor (Do Not Track,
 * no JavaScript and bots are not counted).
 */
function Visits({ i, range }: { i: AdminInsights; range: Data["range"] }) {
  const days = i.daily.map((r) => r.day);
  const visits = i.daily.reduce((n, r) => n + r.visits, 0);
  const views = i.daily.reduce((n, r) => n + r.page_views, 0);
  const regs = i.daily.reduce((n, r) => n + r.registrations, 0);
  const since = i.visits.since;
  const sections = i.visits.by_section;
  const top = sections.reduce((n, b) => n + b.count, 0);
  return (
    <section aria-label="Site visits" className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-fg-muted">Site visits</h2>
      <KpiGrid>
        <Kpi size="lg" label="Visits today" value={fmt(i.today.visits.current)} current={i.today.visits.current} previous={i.today.visits.previous} vs="yesterday" hint="A visit is the first page someone opens after 30 minutes away (IST day, so far)." />
        <Kpi size="lg" label="Page views today" value={fmt(i.today.page_views.current)} current={i.today.page_views.current} previous={i.today.page_views.previous} vs="yesterday" hint="Every page shown, including moves between pages." />
        <Kpi size="lg" label={`Visits, ${RANGE_TEXT[range]}`} value={fmt(visits)} hint={`${fmt(views)} page views · ${visits ? (views / visits).toFixed(1) : "0"} pages per visit`} />
        <Kpi
          size="lg"
          label="Visits per registration"
          value={regs ? (visits / regs).toFixed(0) : "—"}
          hint={regs ? `${fmt(regs)} registrations from ${fmt(visits)} visits ${RANGE_IN[range]} (${share(regs, visits)} of visits)` : "No registrations in this range."}
        />
      </KpiGrid>
      <Card className="p-5 sm:p-6">
        <Two>
          <TimeSeries
            title="Visits and registrations"
            question="How many people arrive, and how many sign up?"
            days={days}
            summary={`${fmt(visits)} visits ${RANGE_IN[range]}`}
            series={[
              { label: "Visits", values: i.daily.map((r) => r.visits), color: C.primary },
              { label: "New visitors", values: i.daily.map((r) => r.new_visitors), color: C.blue, kind: "line" },
              { label: "Registrations", values: i.daily.map((r) => r.registrations), color: C.green, kind: "line" },
            ]}
          />
          <div>
            <h3 className="font-semibold">Where visits start</h3>
            <p className="mt-1 text-sm text-fg-muted">The section of the first page of each visit, {RANGE_TEXT[range]}.</p>
            {sections.length === 0 ? (
              <p className="mt-4 text-sm text-fg-muted">No visits counted in this range yet.</p>
            ) : (
              <ul className="mt-4 space-y-2 text-sm">
                {sections.slice(0, 10).map((b) => (
                  <li key={b.key} className="flex items-center gap-3">
                    <span className="w-40 shrink-0 truncate">{SECTION_LABEL[b.key] ?? b.key}</span>
                    <span aria-hidden className="h-2 rounded-sm bg-fg/70" style={{ width: `${Math.max(2, (b.count / top) * 100) * 0.6}%` }} />
                    <span className="tabular-nums text-fg-muted">
                      {fmt(b.count)} · {share(b.count, top)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Two>
        <p className="mt-4 text-xs text-fg-subtle">
          {since ? `Counted since ${since} (IST). ` : "No visits counted yet: counting starts with the release that added it. "}
          Anonymous daily totals only: no account, IP or cookie is stored, so staff visits are included and unique people can&rsquo;t be counted. Browsers with Do
          Not Track or Global Privacy Control on, and known bots, aren&rsquo;t counted, so treat these as a floor.
        </p>
      </Card>
    </section>
  );
}

/* ================================================================== USERS & GROWTH */

export function UsersTab({ d }: { d: Data }) {
  const i = d.insights.value;
  const m = d.metrics.value;
  const cumulative = useMemo(() => {
    if (!i) return [];
    let acc = i.users.total_at_range_start;
    return i.daily.map((r) => (acc += r.registrations));
  }, [i]);
  if (!i) return <Pending l={d.insights} what="User analytics" />;
  const p = i.period.current;
  const q = i.period.previous;
  const growth = i.users.total_at_range_start > 0 ? share(i.users.total - i.users.total_at_range_start, i.users.total_at_range_start) : null;
  return (
    <Stack>
      <Panel title="Registrations" description={`New accounts. Days are IST calendar days; the range is ${RANGE_THE[d.range]} (${p.start} to ${p.end}).`}>
        <KpiGrid cols={5}>
          <Kpi label="Total registered" value={fmt(i.users.total)} hint={growth ? `${growth} growth ${RANGE_IN[d.range]}` : "All accounts"} />
          <Kpi label="Today" value={fmt(i.today.registrations.current)} current={i.today.registrations.current} previous={i.today.registrations.previous} vs="yesterday" />
          <Kpi label="Yesterday" value={fmt(i.today.registrations.previous ?? 0)} />
          <Kpi label="Last 7 days" value={fmt(i.registrations.d7.current)} current={i.registrations.d7.current} previous={i.registrations.d7.previous} vs="7 days before" />
          <Kpi label="Last 30 days" value={fmt(i.registrations.d30.current)} current={i.registrations.d30.current} previous={i.registrations.d30.previous} vs="30 days before" />
        </KpiGrid>
        <div className="mt-8">
          <Two>
            <TimeSeries
              title="Total registered users"
              question="How fast is the user base growing?"
              days={i.daily.map((r) => r.day)}
              series={[{ label: "Registered users (cumulative)", values: cumulative, color: C.blue, kind: "line" }]}
              summary={growth ? `${growth} ${RANGE_IN[d.range]}` : undefined}
            />
            <TimeSeries
              title="Registrations per day"
              question="Which days bring new accounts?"
              days={i.daily.map((r) => r.day)}
              summary={`${fmt(p.registrations)} ${RANGE_IN[d.range]}`}
              series={[{ label: "Registrations", values: i.daily.map((r) => r.registrations), color: C.blue }]}
            />
          </Two>
        </div>
      </Panel>

      <Panel
        title="Sign-ins and account use"
        description="Signed in = a real sign-in (password or Google), not a token refresh. Counts are unique accounts. Active = answered at least one question."
      >
        <KpiGrid>
          <Kpi label="Signed in today" value={i.users.signed_in_today === null ? "—" : fmt(i.users.signed_in_today)} hint="Unique accounts since midnight IST" />
          <Kpi label="Signed in, 7 days" value={i.users.signed_in_7d === null ? "—" : fmt(i.users.signed_in_7d)} hint="Unique accounts" />
          <Kpi label="Signed in, 30 days" value={i.users.signed_in_30d === null ? "—" : fmt(i.users.signed_in_30d)} hint="Unique accounts" />
          <Kpi label={`Signed in, ${RANGE_TEXT[d.range]}`} value={i.users.signed_in_in_range === null ? "—" : fmt(i.users.signed_in_in_range)} hint="Unique accounts" />
          <Kpi
            label="Registered, never signed in"
            value={i.users.never_signed_in === null ? "—" : fmt(i.users.never_signed_in)}
            tone={i.users.never_signed_in ? "warn" : undefined}
            hint={i.users.signed_in_ever === null ? undefined : `Registration → first sign-in: ${share(i.users.signed_in_ever, i.users.total)}`}
          />
          <Kpi
            label="Registered, never answered"
            value={fmt(Math.max(0, i.users.total - i.users.answered_ever))}
            tone={i.users.total - i.users.answered_ever > 0 ? "warn" : undefined}
            hint={`Registration → first answer: ${share(i.users.answered_ever, i.users.total)} of all accounts`}
          />
          <Kpi label="Signed-in sessions" value={i.users.sessions_open === null ? "—" : fmt(i.users.sessions_open)} hint="Open sessions across all devices (one person can have several)" />
          <Kpi
            label="Online now (approx.)"
            value={i.users.sessions_refreshed_60m === null ? "—" : fmt(i.users.sessions_refreshed_60m)}
            hint={`Accounts whose session refreshed in the last hour · ${fmt(i.users.answering_15m)} answering in the last 15 min`}
          />
        </KpiGrid>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <Unavailable
            title="Total sign-in events and daily sign-in trend"
            why="Supabase stores only each account's latest sign-in time and its auth audit log is empty, so earlier sign-ins (and how often each person signs in) are not recorded anywhere. Unique counts above are exact because they only need the latest sign-in."
            needs="record one row per sign-in (for example a Supabase auth hook or the API logging each new session) from now on; history before that can't be recovered."
          />
          <Unavailable
            title="Registration sources (campaign, referrer)"
            why="Sign-up only records the method (Google or email, below). No UTM, referrer or invite source is stored."
            needs="save the landing page's UTM/referrer with the profile at sign-up."
          />
        </div>
      </Panel>

      <Panel title="Active students: new and returning" description={`New = registered on that day (per day) or within the range (totals). Returning = registered earlier. Each student counts once per day or per range.`}>
        <KpiGrid>
          <Kpi label={`Active, ${RANGE_TEXT[d.range]}`} value={fmt(p.active_users)} current={p.active_users} previous={q?.active_users ?? null} vs={PREV_TEXT[d.range]} />
          <Kpi label="New and active" value={fmt(p.new_active)} current={p.new_active} previous={q?.new_active ?? null} vs={PREV_TEXT[d.range]} hint="Registered in the range and answered" />
          <Kpi label="Returning and active" value={fmt(p.returning_active)} current={p.returning_active} previous={q?.returning_active ?? null} vs={PREV_TEXT[d.range]} hint="Registered before the range and answered in it" />
          <Kpi label="Stickiness (DAU ÷ MAU)" value={share(i.active.dau.current, i.active.mau.current)} hint="Share of this month's students who practised today" />
        </KpiGrid>
        <div className="mt-8">
          <Two>
            <TimeSeries
              title="New vs returning students per day"
              question="Is growth coming from new people or from people coming back?"
              days={i.daily.map((r) => r.day)}
              series={[
                { label: "Returning", values: i.daily.map((r) => r.returning_active), color: C.primary, stack: true },
                { label: "New", values: i.daily.map((r) => r.new_active), color: C.green, stack: true },
              ]}
            />
            <TimeSeries
              title="Registrations vs active students"
              question="Do sign-ups convert into usage? (Daily sign-ins aren't recorded, so this compares with students who answered.)"
              days={i.daily.map((r) => r.day)}
              series={[
                { label: "Registrations", values: i.daily.map((r) => r.registrations), color: C.blue },
                { label: "Active students", values: i.daily.map((r) => r.active_users), color: C.orange },
              ]}
            />
          </Two>
        </div>
      </Panel>

      <Panel title="Activation and retention">
        <Two>
          <Funnel
            title={`Activation of people who registered ${RANGE_IN[d.range]}`}
            question="Where do new accounts stop?"
            steps={[
              { label: "Registered", count: i.funnel.registered },
              { label: "Finished onboarding", count: i.funnel.onboarded },
              { label: "Answered a question", count: i.funnel.answered_once },
              { label: "Came back another day", count: i.funnel.answered_two_days, hint: "Answered on two or more IST days" },
              { label: "Submitted a full paper", count: i.funnel.submitted_paper },
              { label: "Paid for Plus", count: i.funnel.paid },
            ]}
          />
          <div className="min-w-0">
            <h3 className="text-base font-medium">Weekly retention</h3>
            <p className="mt-0.5 text-sm text-fg-muted">Of each week&apos;s sign-ups, the share who answered a question in that week and the weeks after (last 8 weeks, IST, weeks start Monday).</p>
            <div className="mt-3">{i.retention.length ? <CohortTable cohorts={i.retention} /> : <p className="text-sm text-fg-muted">No sign-ups in the last 8 weeks.</p>}</div>
          </div>
        </Two>
      </Panel>

      <Panel title="Accounts">
        <Two>
          <BarList
            title="Sign-in methods"
            question="One account can have both, so these can add up to more than the total."
            rows={i.users.by_provider.map((r) => ({ key: r.key, count: r.count }))}
            label={{ google: "Google", email: "Email and password" }}
            format={fmt}
          />
          {m ? (
            <KpiGrid cols={3}>
              <Kpi label="Finished onboarding" value={fmt(m.users.onboarded)} hint={share(m.users.onboarded, m.users.total)} />
              <Kpi label="Email not confirmed" value={fmt(m.users.email_unconfirmed)} />
              <Kpi label="Admins" value={fmt(m.users.admins)} />
            </KpiGrid>
          ) : (
            <Pending l={d.metrics} what="Account details" />
          )}
        </Two>
      </Panel>

      <SearchPanel l={d.search} />
    </Stack>
  );
}

/* ================================================================== ENGAGEMENT */

export function EngagementTab({ d }: { d: Data }) {
  const i = d.insights.value;
  const m = d.metrics.value;
  if (!i) return <Pending l={d.insights} what="Engagement" />;
  const p = i.period.current;
  const q = i.period.previous;
  const per = (a: number, b: number) => (b ? Math.round((a / b) * 10) / 10 : 0);
  return (
    <Stack>
      <Panel title="Practice" description="Answers are submitted responses. Question views are not recorded, so they are not shown or mixed in.">
        <KpiGrid>
          <Kpi label={`Answers, ${RANGE_TEXT[d.range]}`} value={fmt(p.attempts)} current={p.attempts} previous={q?.attempts ?? null} vs={PREV_TEXT[d.range]} />
          <Kpi label="Answers today" value={fmt(i.today.attempts.current)} current={i.today.attempts.current} previous={i.today.attempts.previous} vs="yesterday" />
          <Kpi label="Students answering" value={fmt(p.active_users)} current={p.active_users} previous={q?.active_users ?? null} vs={PREV_TEXT[d.range]} hint="Unique students" />
          <Kpi
            label="Answers per active student"
            value={per(p.attempts, p.active_users).toString()}
            hint={q ? `${PREV_TEXT[d.range]}: ${per(q.attempts, q.active_users)}` : undefined}
          />
          <Kpi label="Accuracy" value={pct(p.correct_rate)} hint={q ? `${PREV_TEXT[d.range]}: ${pct(q.correct_rate)}` : "Correct answers ÷ answers"} />
          <Kpi label="Practice sessions started" value={fmt(p.sessions_started)} current={p.sessions_started} previous={q?.sessions_started ?? null} vs={PREV_TEXT[d.range]} />
          <Kpi label="Answering right now" value={fmt(i.users.answering_15m)} hint="Students who answered in the last 15 minutes" />
          {m && <Kpi label="Answers, all time" value={fmt(m.activity.attempts_total)} />}
        </KpiGrid>
        <div className="mt-8">
          <TimeSeries
            title="Answers and active students per day"
            question="Is practice growing, and is it a few heavy users or many students?"
            days={i.daily.map((r) => r.day)}
            series={[
              { label: "Answers", values: i.daily.map((r) => r.attempts), color: C.blue },
              { label: "Active students", values: i.daily.map((r) => r.active_users), color: C.primary, kind: "line" },
            ]}
          />
        </div>
      </Panel>

      <Panel
        title="Full papers (mock tests)"
        description="A full paper is a whole past paper taken as one test. Submitted = finished and scored. Abandoned = not submitted and untouched for 24 hours, or closed. Accuracy = correct ÷ answered in submitted papers."
      >
        <KpiGrid>
          <Kpi label="Papers started" value={fmt(p.papers_started)} current={p.papers_started} previous={q?.papers_started ?? null} vs={PREV_TEXT[d.range]} />
          <Kpi label="Papers started today" value={fmt(i.today.papers_started.current)} current={i.today.papers_started.current} previous={i.today.papers_started.previous} vs="yesterday" />
          <Kpi label="Papers submitted" value={fmt(p.papers_submitted)} current={p.papers_submitted} previous={q?.papers_submitted ?? null} vs={PREV_TEXT[d.range]} hint={`Completion: ${share(p.papers_submitted, p.papers_started)} of papers started`} />
          <Kpi label="Papers abandoned" value={fmt(p.papers_abandoned)} current={p.papers_abandoned} previous={q?.papers_abandoned ?? null} vs={PREV_TEXT[d.range]} invert />
          <Kpi label="Students taking papers" value={fmt(p.paper_participants)} current={p.paper_participants} previous={q?.paper_participants ?? null} vs={PREV_TEXT[d.range]} hint="Unique students who started one" />
          <Kpi label="Average accuracy" value={pct(p.avg_paper_accuracy)} hint="In submitted papers" />
          <Kpi label="In progress now" value={fmt(i.engagement.papers_in_progress)} hint="Started and touched in the last 24 hours" />
          {m && <Kpi label="Papers, all time" value={fmt(m.activity.paper_sessions_total)} hint={`${fmt(m.activity.paper_sessions_completed)} submitted`} />}
        </KpiGrid>
        <div className="mt-8">
          <TimeSeries
            title="Papers started and submitted per day"
            question="Do students finish the papers they start?"
            days={i.daily.map((r) => r.day)}
            series={[
              { label: "Started", values: i.daily.map((r) => r.papers_started), color: C.blue },
              { label: "Submitted", values: i.daily.map((r) => r.papers_submitted), color: C.green },
            ]}
            format={fmt}
          />
        </div>
      </Panel>

      <Panel title="What students practise" description={`Ranked by answers ${RANGE_IN[d.range]}. Accuracy is correct ÷ answered.`}>
        <div className="grid gap-8 xl:grid-cols-2">
          <RankTable title="Subjects" rows={i.engagement.top_subjects} />
          <RankTable title="Chapters (top 10)" rows={i.engagement.top_chapters} />
        </div>
        <div className="mt-8">
          <RankTable title="Most answered questions (top 10)" rows={i.engagement.top_questions} link />
        </div>
      </Panel>

      <Panel title="Study tools">
        <Two>
          <BarList title={`Sessions by mode, ${RANGE_TEXT[d.range]}`} rows={i.engagement.sessions_by_mode} label={MODE_LABEL} format={fmt} />
          {m ? (
            <KpiGrid cols={3}>
              <Kpi label="Bookmarks" value={fmt(m.activity.bookmarks)} />
              <Kpi label="Open mistakes" value={fmt(m.activity.mistakes_open)} hint="In students' notebooks" />
              <Kpi label="Study plans" value={fmt(m.activity.study_plans)} />
            </KpiGrid>
          ) : (
            <Pending l={d.metrics} what="Study tools" />
          )}
        </Two>
      </Panel>
    </Stack>
  );
}

const MODE_LABEL: Record<string, string> = { MIXED: "Quick practice (mixed)", CHAPTER: "Chapter", SUBJECT: "Subject", TOPIC: "Topic", PYQ_PAPER: "Full paper", MISTAKES: "Mistakes", BOOKMARKS: "Bookmarks" };

function RankTable({ title, rows, link }: { title: string; rows: AdminInsights["engagement"]["top_subjects"]; link?: boolean }) {
  return (
    <div className="min-w-0">
      <h3 className="text-base font-medium">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">No answers in this range.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">#</th>
                <th className="py-2 pr-3 font-medium">{link ? "Question" : "Name"}</th>
                <th className="py-2 pr-3 text-right font-medium">Answers</th>
                <th className="py-2 pr-3 text-right font-medium">Students</th>
                <th className="py-2 text-right font-medium">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, k) => (
                <tr key={r.key} className="border-t border-line">
                  <td className="py-2 pr-3 tabular-nums text-fg-muted">{k + 1}</td>
                  <td className="max-w-[26rem] py-2 pr-3">
                    {link && r.key !== "removed" ? (
                      <Link className="block truncate underline-offset-2 hover:underline" href={`/jee/questions/${r.key}/`} title={r.key}>
                        {r.label || r.key}
                        <span className="ml-2 text-fg-subtle">{r.key.slice(0, 48)}…</span>
                      </Link>
                    ) : (
                      <span className="block truncate" title={r.label}>
                        {r.label}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.attempts)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.students)}</td>
                  <td className="py-2 text-right tabular-nums">{pct(r.correct_rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ================================================================== REVENUE */

export function RevenueTab({ d }: { d: Data }) {
  const i = d.insights.value;
  const m = d.metrics.value;
  if (!i) return <Pending l={d.insights} what="Revenue" />;
  const r = i.revenue;
  const p = i.period.current;
  const q = i.period.previous;
  const free = Math.max(0, i.users.total - r.plus_active);
  return (
    <Stack>
      <Panel
        title="Payments and revenue"
        description={
          <>
            <strong className="font-medium text-fg">Payments</strong> are money captured by Razorpay when a student pays.{" "}
            <strong className="font-medium text-fg">Recognised revenue</strong> spreads each Plus pass&apos;s price evenly over the days it covers, so a one-year
            pass bought today is mostly <em>deferred</em>. This is an estimate for planning, not accounting advice. Staff test purchases count unless hidden.
          </>
        }
      >
        <KpiGrid>
          <Kpi label="Payments today" value={rupees(i.today.revenue_paise.current)} current={i.today.revenue_paise.current} previous={i.today.revenue_paise.previous} vs="yesterday" />
          <Kpi label="Payments this month" value={rupees(r.month_paise)} current={r.month_paise} previous={r.prev_month_paise} vs="last month" hint="Since the 1st, IST" />
          <Kpi label={`Payments, ${RANGE_TEXT[d.range]}`} value={rupees(p.revenue_paise)} current={p.revenue_paise} previous={q?.revenue_paise ?? null} vs={PREV_TEXT[d.range]} hint={`${fmt(p.paid_orders)} paid order(s)`} />
          <Kpi label="Payments, all time" value={rupees(r.gross_paise_total)} hint={`${rupees(r.refunded_paise_total)} refunded · net ${rupees(Math.max(0, r.gross_paise_total - r.refunded_paise_total))}`} />
          <Kpi label="Recognised to date" value={rupees(r.recognised_paise_to_date)} hint="Earned so far from passes already paid for" />
          <Kpi label="Deferred" value={rupees(r.deferred_paise)} hint="Paid for, still to be earned as passes run" />
          <Kpi label={`Refunds, ${RANGE_TEXT[d.range]}`} value={rupees(p.refunded_paise)} />
          <Kpi label={`Failed payments, ${RANGE_TEXT[d.range]}`} value={fmt(p.failed_orders)} current={p.failed_orders} previous={q?.failed_orders ?? null} vs={PREV_TEXT[d.range]} invert tone={p.failed_orders ? "warn" : undefined} hint={r.last_failed_at ? `Last ${ago(r.last_failed_at)}` : "None recorded"} />
        </KpiGrid>
        <div className="mt-8">
          <TimeSeries
            title="Payments per day"
            question="When do students pay?"
            days={i.daily.map((x) => x.day)}
            series={[{ label: "Payments", values: i.daily.map((x) => x.revenue_paise), color: C.pink }]}
            format={(n) => (n === 0 ? "₹0" : `₹${fmtCompact(n / 100)}`)}
            summary={rupees(p.revenue_paise)}
          />
        </div>
      </Panel>

      <AdsPanel l={d.ads} paymentsMonthPaise={r.month_paise} />

      <Panel title="Plus subscribers" description="Plus is a pass for a fixed period (it does not auto-renew), so 'cancelled' here means a pass that was revoked or refunded.">
        <KpiGrid>
          <Kpi label="Plus right now" value={fmt(r.plus_active)} hint={r.plus_active_by_source.map((s) => `${fmt(s.count)} ${SOURCE_LABEL[s.key] ?? s.key}`).join(" · ") || "None"} />
          <Kpi label="Free accounts" value={fmt(free)} hint={share(free, i.users.total)} />
          <Kpi label="Paying students" value={fmt(r.paying_users)} hint={`Conversion: ${share(r.paying_users, i.users.total)} of accounts have paid`} />
          <Kpi label={`New Plus, ${RANGE_TEXT[d.range]}`} value={fmt(p.plus_started)} current={p.plus_started} previous={q?.plus_started ?? null} vs={PREV_TEXT[d.range]} hint="Passes that started (any source)" />
          <Kpi label="Expiring in 7 days" value={fmt(r.plus_expiring_7d)} tone={r.plus_expiring_7d ? "warn" : undefined} />
          <Kpi label="Expiring in 30 days" value={fmt(r.plus_expiring_30d)} />
          <Kpi label="Revoked passes" value={fmt(r.plus_revoked)} hint="All time" />
          <Kpi label="Unpaid checkouts" value={fmt(r.pending_orders)} hint="Orders created but never paid" />
        </KpiGrid>
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <BarList title="When active passes end" question="Months (IST) in which current Plus passes expire." rows={r.expiry_by_month.map((x) => ({ key: x.key, count: x.count }))} format={fmt} empty="No active passes." />
          <BarList title="Orders by status" rows={r.orders_by_status} label={{ CREATED: "Created, not paid", PAID: "Paid", FAILED: "Failed", REFUNDED: "Refunded" }} format={fmt} />
          {m ? (
            <BarList
              title="Upgrade steps, 30 days"
              question="Cookieless daily counters from the site."
              rows={m.analytics_30d.filter((e) => UPGRADE_EVENTS[e.event]).map((e) => ({ key: e.event, count: e.count }))}
              label={UPGRADE_EVENTS}
              format={fmt}
              empty="No upgrade events recorded."
            />
          ) : (
            <Pending l={d.metrics} what="Upgrade events" />
          )}
          {m && (
            <BarList
              title="Sign-in prompts and Plus promotions, 30 days"
              question="Daily counts only. Detail by prompt, arm and campaign: GET /admin/analytics/daily."
              rows={m.analytics_30d.filter((e) => PROMO_EVENTS[e.event]).map((e) => ({ key: e.event, count: e.count }))}
              label={PROMO_EVENTS}
              format={fmt}
              empty="Nothing recorded yet."
            />
          )}
        </div>
      </Panel>

      {m && (
        <Panel title="Razorpay">
          <KpiGrid>
            <Kpi label="Last payment" value={ago(m.billing.last_paid_at)} />
            <Kpi label="Last webhook" value={ago(m.billing.last_webhook_at)} />
            <Kpi label="Unprocessed webhooks" value={fmt(m.billing.webhooks_unprocessed)} tone={m.billing.webhooks_unprocessed ? "bad" : undefined} />
            <Kpi label="Orders, all time" value={fmt(sumBuckets(m.billing.orders_by_status))} hint={`${fmt(bucket(m.billing.orders_by_status, "PAID"))} paid`} />
          </KpiGrid>
        </Panel>
      )}
    </Stack>
  );
}

const SOURCE_LABEL: Record<string, string> = { PURCHASE: "bought", PROMO: "promo", SUPPORT_GRANT: "granted by support", REFERRAL: "invite reward" };
const UPGRADE_EVENTS: Record<string, string> = {
  pricing_view: "Pricing page viewed",
  upgrade_prompt_shown: "Upgrade prompt shown",
  upgrade_prompt_clicked: "Upgrade prompt clicked",
  checkout_start: "Checkout started",
  checkout_submitted: "Checkout submitted",
  payment_link_created: "Payment link created",
  payment_confirmed: "Payment confirmed",
};
const PROMO_EVENTS: Record<string, string> = {
  sign_in_prompt_shown: "Sign-in prompt shown",
  sign_in_cta_clicked: "Sign-in prompt pressed",
  sign_in_prompt_dismissed: "Sign-in prompt closed",
  sign_in_completed: "Signed in from a prompt",
  signup_completed: "New accounts finished",
  question_answered: "Public questions answered",
  house_ad_impression: "Plus promotion seen",
  house_ad_clicked: "Plus promotion pressed",
};

/* ================================================================== CONTENT & SUPPORT */

export function ContentTab({ d }: { d: Data }) {
  const i = d.insights.value;
  const m = d.metrics.value;
  const [filter, setFilter] = useState("");
  if (!m && !i) return <Pending l={d.metrics} what="Content" />;
  const c = i?.content;
  const chapters = (c?.by_chapter ?? []).filter((r) => `${r.subject} ${r.chapter}`.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <Stack>
      {m && (
        <Panel title="Student reports and doubts">
          <KpiGrid cols={3}>
            <Kpi label="Open question reports" value={fmt(m.support.reports_open)} tone={m.support.reports_open ? "warn" : undefined} />
            <Kpi label="Open doubts" value={fmt(m.support.doubts_open)} />
          </KpiGrid>
          <OpenReports loadedAt={d.loadedAt} onResolved={d.refresh} />
        </Panel>
      )}

      {m && (
        <Panel title="Question bank">
          <KpiGrid cols={5}>
            <Kpi label="Total questions" value={fmt(c?.total ?? m.content.published + m.content.drafts + m.content.archived)} />
            <Kpi label="Published" value={fmt(m.content.published)} hint={`${fmt(m.content.in_sitemap)} in the sitemap`} />
            <Kpi label="Drafts" value={fmt(m.content.drafts)} />
            <Kpi label="Archived" value={fmt(m.content.archived)} />
            <Kpi label="Full papers" value={fmt(m.content.papers)} />
          </KpiGrid>
        </Panel>
      )}

      {c && m && (
        <Panel title="Data quality (published questions)" description="Gaps a student could notice. Each number is a count of published questions.">
          <KpiGrid>
            <Kpi label="With an answer key" value={fmt(c.published_with_answer)} hint={share(c.published_with_answer, c.published)} />
            <QualityKpi label="Missing an answer key" n={c.published_without_answer} of={c.published} />
            <QualityKpi label="No worked solution" n={c.published_without_solution} of={c.published} soft />
            <QualityKpi label="No chapter" n={c.published_without_chapter} of={c.published} />
            <QualityKpi label="No difficulty" n={c.published_without_difficulty} of={c.published} soft />
            <QualityKpi label="No year" n={c.published_without_year} of={c.published} soft />
            <QualityKpi label="Image only, no text" n={m.content.published_without_text} of={c.published} soft />
            <QualityKpi label="Paper-only (no chapter page)" n={m.content.paper_only_published} of={c.published} soft />
          </KpiGrid>
        </Panel>
      )}

      {m && (
        <Panel title="Distribution">
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            {c && <BarList title="Published by exam" rows={c.by_exam} format={fmt} />}
            <BarList title="Published by subject" rows={m.content.by_exam_subject.map((r) => ({ key: `${r.exam} · ${r.subject}`, count: r.published, note: r.draft ? `${fmt(r.draft)} draft` : undefined }))} format={fmt} />
            <BarList title="Difficulty (published)" rows={m.content.by_difficulty_published} label={{ EASY: "Easy", MEDIUM: "Medium", HARD: "Hard", NOT_RATED: "Not rated" }} format={fmt} />
            <BarList title="Verification (all questions)" rows={m.content.by_verification} label={VERIFICATION_LABEL} format={fmt} />
            <BarList title="Who set the difficulty (published)" rows={m.pipeline.difficulty_by_source} label={DIFFICULTY_SOURCE_LABEL} format={fmt} />
          </div>
          {c && (
            <details className="group mt-8 rounded-xl border border-line">
              <summary className="cursor-pointer list-none px-4 py-3 text-base font-medium marker:hidden">
                <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>
                  ›
                </span>
                Questions by chapter ({fmt(c.by_chapter.length)} chapters)
              </summary>
              <div className="border-t border-line p-4">
                <label className="block text-sm">
                  <span className="text-fg-muted">Filter chapters</span>
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} className="mt-1 h-10 w-full max-w-sm rounded-md border border-line-strong bg-bg px-3" placeholder="e.g. electrostatics" />
                </label>
                <div className="mt-4 max-h-[28rem] overflow-auto">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead className="sticky top-0 bg-surface text-fg-muted">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Subject</th>
                        <th className="py-2 pr-3 font-medium">Chapter</th>
                        <th className="py-2 pr-3 text-right font-medium">Published</th>
                        <th className="py-2 text-right font-medium">Draft</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chapters.map((r) => (
                        <tr key={`${r.subject}|${r.chapter}`} className="border-t border-line">
                          <td className="py-1.5 pr-3 text-fg-muted">{r.subject}</td>
                          <td className={cn("py-1.5 pr-3", r.chapter === "No chapter" && "text-review")}>{r.chapter}</td>
                          <td className={cn("py-1.5 pr-3 text-right tabular-nums", r.published === 0 && "text-fg-subtle")}>{fmt(r.published)}</td>
                          <td className="py-1.5 text-right tabular-nums">{fmt(r.draft)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          )}
        </Panel>
      )}

      {m && (
        <Panel title="Content pipeline and AI">
          <KpiGrid>
            <Kpi label="Ingestion jobs" value={fmt(sumBuckets(m.pipeline.jobs_by_status))} hint={`Last ${ago(m.pipeline.last_job_at)}`} />
            <Kpi label="Failed jobs" value={fmt(bucket(m.pipeline.jobs_by_status, "DEAD"))} tone={bucket(m.pipeline.jobs_by_status, "DEAD") ? "warn" : undefined} />
            <Kpi label="AI runs, 30 days" value={fmt(m.pipeline.ai_runs_30d)} />
            <Kpi label="Recorded AI cost, 30 days" value={`$${m.pipeline.ai_cost_usd_30d.toFixed(2)}`} hint="From the API's own AI-run log" />
          </KpiGrid>
        </Panel>
      )}
    </Stack>
  );
}

/** Where a reported question lives. CUET questions have no public question page. */
function reportHref(exam: string | null, slug: string) {
  if (exam === "NEET_UG") return `/neet/questions/${slug}/`;
  return exam?.startsWith("JEE") ? `/jee/questions/${slug}/` : null;
}

type OpenReport = AdminReports["reports"][number];

/** A reply in the admin's own mail app, with the question named so the student knows which report it answers. */
function replyHref(email: string, href: string | null) {
  const body = `Hi,\n\nThanks for reporting a question on TabbyPrep${href ? `:\nhttps://tabbyprep.in${href}` : "."}\n\n`;
  return `mailto:${encodeURIComponent(email).replace("%40", "@")}?subject=${encodeURIComponent("Your TabbyPrep question report")}&body=${encodeURIComponent(body)}`;
}

function OpenReports({ loadedAt, onResolved }: { loadedAt: string | null; onResolved: () => void }) {
  const [reports, setReports] = useState<OpenReport[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const open = reports?.filter((r) => !done.has(r.id));

  // Reloads whenever the dashboard does (Refresh, or after a report is resolved).
  useEffect(() => {
    let live = true;
    adminReports()
      .then((r) => {
        if (!live) return;
        setReports(r);
        setLoadError(null);
      })
      .catch((e) => live && setLoadError(isApiError(e) ? `Could not load the reports: ${e.message}` : "Could not load the reports. Press Refresh."));
    return () => {
      live = false;
    };
  }, [loadedAt]);

  async function resolve(id: string) {
    setBusy(id);
    setError(null);
    try {
      await resolveReport(id);
      setDone((s) => new Set(s).add(id));
      onResolved();
    } catch (e) {
      setError(isApiError(e) ? `Could not resolve the report: ${e.message}` : "Could not resolve the report. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <h3 className="mt-6 text-base font-medium">Open reports</h3>
      {(error ?? loadError) && (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error ?? loadError}
        </p>
      )}
      {!open ? (
        !loadError && <p className="mt-2 text-sm text-fg-muted">Loading reports…</p>
      ) : open.length === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">No open reports.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line text-sm">
          {open.map((r) => {
            const href = r.question_slug ? reportHref(r.exam, r.question_slug) : null;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <span className="text-fg-muted">{istTime(r.created_at)}</span>
                <span className="rounded bg-surface-3 px-1.5 text-xs">{r.reason}</span>
                {href ? (
                  <Link className="min-w-0 break-all underline" href={href}>
                    {r.question_slug}
                  </Link>
                ) : (
                  <span className="min-w-0 break-all text-fg-muted">{r.question_slug ?? "question removed"}</span>
                )}
                <Button variant="secondary" size="sm" className="ml-auto" disabled={busy !== null} aria-busy={busy === r.id} onClick={() => void resolve(r.id)}>
                  {busy === r.id ? "Resolving…" : "Mark resolved"}
                </Button>
                {r.note && <span className="basis-full break-words text-fg-muted">{r.note}</span>}
                {r.reporter_email ? (
                  <span className="basis-full">
                    From <span className="select-all break-all font-medium">{r.reporter_email}</span> ·{" "}
                    <a className="underline" href={replyHref(r.reporter_email, href)}>
                      Reply by email
                    </a>
                  </span>
                ) : (
                  <span className="basis-full text-fg-muted">Sent while signed out, so there is no email to reply to.</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function QualityKpi({ label, n, of, soft }: { label: string; n: number; of: number; soft?: boolean }) {
  return <Kpi label={label} value={fmt(n)} tone={n > 0 && !soft ? "warn" : undefined} hint={n > 0 ? `${share(n, of)} of published` : "None"} />;
}

const VERIFICATION_LABEL: Record<string, string> = {
  OFFICIAL_KEY_MATCHED: "Official key matched",
  HUMAN_VERIFIED: "Human reviewed",
  AUTOMATED_CHECKS_PASSED: "AI checked",
  PENDING: "Pending",
  HUMAN_REVIEW_REQUIRED: "Needs human review",
  DISPUTED: "Disputed",
};
const DIFFICULTY_SOURCE_LABEL: Record<string, string> = { AI: "AI estimate", ADMIN: "Reviewer", IMPORT: "Import", STATS: "Student results", NONE: "Not recorded" };

/* ================================================================== SYSTEM & API */

const SERVICE_LABEL: Record<string, string> = { "projectx-web": "Website", "projectx-api": "API" };
const serviceName = (s: string) => SERVICE_LABEL[s] ?? s;

export function SystemTab({ d }: { d: Data }) {
  const m = d.metrics.value;
  const t = d.traffic.value;
  const l = d.limits.value;
  const h = d.health;
  const days = useMemo(() => [...new Set((t?.daily ?? []).map((r) => r.day))].sort(), [t]);
  const byDay = (svc: string, k: "requests" | "s4xx" | "s5xx" | "error_logs") => days.map((day) => t?.daily.find((r) => r.day === day && r.service === svc)?.[k] ?? 0);
  const allDay = (k: "s4xx" | "s5xx" | "error_logs") => days.map((day) => (t?.daily ?? []).filter((r) => r.day === day).reduce((a, r) => a + r[k], 0));
  return (
    <Stack>
      <Panel title="Health" description={d.loadedAt ? `Last successful refresh ${istTime(d.loadedAt)} (${ago(d.loadedAt)}).` : undefined}>
        <KpiGrid>
          <Kpi label="API" value={h ? (h.ok ? "Up" : "Down") : "…"} tone={h && !h.ok ? "bad" : undefined} hint={h ? `Health check: ${h.status}` : "Checking"} />
          <Kpi label="Database" value={h?.db ? (h.db === "ok" ? "Connected" : h.db) : "—"} tone={h?.db && h.db !== "ok" ? "bad" : undefined} hint="As reported by the API's health check" />
          <Kpi label="Response time" value={h ? `${h.ms} ms` : "—"} hint="Health check, from this browser" />
          <Kpi label="API version" value={h?.version ?? "—"} />
          {m && <Kpi label="Database size" value={bytes(m.database.size_bytes)} />}
          {m && <Kpi label="Last migration" value={m.database.last_migration ?? "—"} />}
        </KpiGrid>
      </Panel>

      <Panel title="API traffic" description="From Cloud Monitoring for each Cloud Run service. 4xx are client errors (bad input, signed out, not found); 5xx are server errors; 429 means rate-limited.">
        {!t ? (
          <Pending l={d.traffic} what="Traffic" />
        ) : !t.available ? (
          <Unavailable title="Cloud Run traffic" why={t.note ?? "Unavailable."} needs="the API running on Cloud Run with roles/monitoring.viewer." />
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              {t.services.map((s) => (
                <div key={s.name} className="rounded-xl border border-line p-4">
                  <h3 className="text-base font-medium">{serviceName(s.name)}</h3>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <Kpi label="Requests today" value={fmt(s.requests_today)} current={s.requests_today} previous={s.requests_yesterday} vs="yesterday" />
                    <Kpi label="Per minute" value={(Math.round((s.requests_last_hour / 60) * 10) / 10).toString()} hint="Average over the last hour" />
                    <Kpi label="Requests, 7 days" value={fmtCompact(s.requests_7d)} />
                    <Kpi label="Error rate (5xx)" value={share(s.status_7d.s5xx, s.requests_7d)} tone={s.status_7d.s5xx / Math.max(1, s.requests_7d) > 0.01 ? "bad" : undefined} hint={`${fmt(s.status_7d.s5xx)} in 7 days`} />
                    <Kpi label="Client errors (4xx)" value={fmt(s.status_7d.s4xx)} hint={`${share(s.status_7d.s4xx, s.requests_7d)} · 7 days`} />
                    <Kpi label="Rate-limited (429)" value={fmt(s.rate_limited_7d)} hint="7 days" />
                    <Kpi label="Average response" value={s.mean_ms_24h === null ? "—" : `${Math.round(s.mean_ms_24h)} ms`} hint="Last 24 hours" />
                    <Kpi label="Slowest 5% (p95)" value={s.p95_ms_24h === null ? "—" : `${Math.round(s.p95_ms_24h)} ms`} hint="Last 24 hours" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8">
              <Two>
                <TimeSeries
                  title="Requests per day"
                  question="How much load is each service under? (last 14 days, IST)"
                  days={days}
                  series={t.services.map((s, k) => ({ label: serviceName(s.name), values: byDay(s.name, "requests"), color: k === 0 ? C.blue : C.primary, stack: true }))}
                />
                <TimeSeries
                  title="Errors per day"
                  question="Are errors rising?"
                  days={days}
                  format={fmt}
                  series={[
                    { label: "4xx responses", values: allDay("s4xx"), color: C.orange },
                    { label: "5xx responses", values: allDay("s5xx"), color: C.red },
                    { label: "Error log lines", values: allDay("error_logs"), color: C.primary, kind: "line" },
                  ]}
                />
              </Two>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              <Unavailable
                title="Requests and latency per endpoint (slowest endpoints)"
                why="Cloud Run's metrics have no route, and the API does not log a route per request, so traffic can only be split by service."
                needs="a log-based metric on a structured request log line with the route template (method + path pattern), or request tracing."
              />
              <Unavailable
                title="External API quotas (Anthropic, Search Console, Razorpay)"
                why="These providers don't expose remaining quota to the app. AI usage is counted from the API's own log (Content tab: AI runs and cost); Razorpay has no request quota."
                needs="the provider's usage API (Anthropic Admin API usage report) with a key stored in Secret Manager."
              />
            </div>
          </>
        )}
      </Panel>

      <Panel title="Plan limits" description="Usage against each service's documented free-plan limit. Bands: below 70% normal, 70–84% approaching, 85–94% high, 95–99% critical, 100% reached.">
        {!l ? (
          <Pending l={d.limits} what="Plan limits" />
        ) : (
          <Limits l={l} />
        )}
      </Panel>

      <Panel title="Recent errors" description="Latest ERROR-level log lines from Cloud Run (last 7 days).">
        {!t ? (
          <Pending l={d.traffic} what="Recent errors" />
        ) : !t.recent_errors.available ? (
          <Unavailable title="Error messages" why={t.recent_errors.note ?? "Unavailable."} />
        ) : t.recent_errors.items.length === 0 ? (
          <p className="text-sm text-fg-muted">No errors logged in the last 7 days.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {t.recent_errors.items.map((e, k) => (
              <li key={`${e.at}-${k}`} className="grid gap-1 py-2.5 sm:grid-cols-[10rem_6rem_1fr] sm:gap-3">
                <span className="text-fg-muted">{istTime(e.at)}</span>
                <span className="text-fg-muted">{serviceName(e.service)}</span>
                <span className="break-words font-mono text-[0.8125rem]">{e.message}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <p className="text-sm text-fg-muted">
        Consoles:{" "}
        {CONSOLES.map((c, k) => (
          <span key={c.href}>
            {k > 0 && " · "}
            <a className="underline" href={c.href} target="_blank" rel="noreferrer">
              {c.label}
            </a>
          </span>
        ))}
      </p>
    </Stack>
  );
}

const CONSOLES = [
  { label: "Cloud Run", href: "https://console.cloud.google.com/run?project=projectx-staging-a7k2" },
  { label: "Logs", href: "https://console.cloud.google.com/logs/query?project=projectx-staging-a7k2" },
  { label: "Supabase", href: "https://supabase.com/dashboard/project/gardheietftxyforposh" },
  { label: "Razorpay", href: "https://dashboard.razorpay.com/" },
  { label: "Search Console", href: "https://search.google.com/search-console?resource_id=sc-domain%3Atabbyprep.in" },
  { label: "AdSense", href: "https://adsense.google.com/" },
];

function Limits({ l }: { l: AdminLimits }) {
  const sb = l.supabase;
  const g = l.gcp;
  const cycleStart = Date.parse(`${sb.cycle_start}T00:00:00Z`);
  const cycleEnd = Date.parse(`${sb.cycle_end}T00:00:00Z`);
  const now = Date.parse(l.generated_at);
  const elapsed = Math.max(1, (now - cycleStart) / 86_400_000);
  const left = Math.max(0, (cycleEnd - now) / 86_400_000);
  // Egress was only metered from the first day with data, so the daily rate uses the metered days.
  const meteredDays = Math.max(1, sb.read_bytes_est_daily.length);
  const egressDays = daysToLimit(sb.read_bytes_est_cycle, sb.egress_limit_bytes, meteredDays, left);
  const resets = new Date(cycleEnd).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
  const run30 = g.services.reduce((a, s) => a + s.requests_30d, 0);
  const inst30 = g.services.reduce((a, s) => a + s.instance_seconds_30d, 0);
  return (
    <>
      <h3 className="text-base font-medium">Supabase ({sb.plan} plan)</h3>
      <p className="mt-0.5 text-sm text-fg-muted">
        Billing cycle {sb.cycle_start} to {sb.cycle_end} ({Math.round(elapsed)} days in, {Math.ceil(left)} left).
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        <QuotaMeter
          label="Egress (estimate)"
          used={sb.read_bytes_est_cycle}
          limit={sb.egress_limit_bytes}
          format={bytes}
          estimate
          resets={resets}
          projection={egressDays === null ? null : egressDays === 0 ? "Limit reached" : `Runs out in about ${egressDays} days`}
          note={
            <>
              Measured by the API ({meteredDays} day(s) of data); misses sign-in traffic.{" "}
              <a className="underline" href={sb.dashboard_url} target="_blank" rel="noreferrer">
                Exact figure on Supabase
              </a>
            </>
          }
        />
        <QuotaMeter label="Database size" used={sb.db_size_bytes} limit={sb.db_limit_bytes} format={bytes} note="Doesn't reset; no growth history is kept, so no projection." />
        <QuotaMeter label="Monthly active users" used={sb.mau} limit={sb.mau_limit} format={fmt} resets={resets} note="Approximate: sign-ins, refreshed sessions and answers this cycle." />
      </div>
      {sb.read_bytes_est_daily.length > 0 && (
        <div className="mt-6">
          <TimeSeries
            title="Data read from Supabase per day (estimate)"
            question="Is egress growing towards the limit?"
            days={sb.read_bytes_est_daily.map((x) => x.day)}
            series={[{ label: "Bytes read", values: sb.read_bytes_est_daily.map((x) => x.bytes), color: C.blue }]}
            format={bytes}
          />
        </div>
      )}
      <h3 className="mt-8 text-base font-medium">Google Cloud Run</h3>
      {!g.available ? (
        <div className="mt-3">
          <Unavailable title="Cloud Run usage" why={g.note ?? "Unavailable."} />
        </div>
      ) : (
        <>
          <p className="mt-0.5 text-sm text-fg-muted">Last 30 days (rolling) against the monthly free tier, which resets on the 1st of each month.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            <QuotaMeter label="Requests" used={run30} limit={g.free_requests_per_month} format={fmtCompact} note="Free tier: 2 million requests a month." />
            <QuotaMeter label="Instance time" used={inst30} limit={g.free_vcpu_seconds_per_month} format={(n) => `${fmt(Math.round(n / 3600))} h`} note="Billable instance seconds against 180,000 vCPU-seconds (1 vCPU per instance)." />
            <BarList title="Cloud Storage by bucket" rows={g.buckets.map((b) => ({ key: b.name, count: b.bytes }))} format={bytes} empty="No buckets reported." />
          </div>
        </>
      )}
    </>
  );
}

/* ================================================================== ACTIVITY */

const KIND_LABEL: Record<AdminActivity["items"][number]["kind"], string> = {
  signup: "Registration",
  last_sign_in: "Sign-in",
  paper_started: "Paper started",
  paper_submitted: "Paper submitted",
  order_paid: "Payment",
  order_failed: "Payment failed",
  plus_started: "Plus",
  report: "Report",
};
const KIND_STYLE: Partial<Record<AdminActivity["items"][number]["kind"], string>> = {
  signup: "bg-info/15 text-info",
  order_paid: "bg-plus/15 text-plus",
  plus_started: "bg-plus/15 text-plus",
  order_failed: "bg-bad/15 text-bad",
  report: "bg-review/15 text-review",
  paper_submitted: "bg-ok/15 text-ok",
};

export function ActivityTab({ d }: { d: Data }) {
  return (
    <Panel
      title="Activity"
      description="Newest first, India time. Students appear as an anonymous tag (S-xxxxx) so you can follow one person across events without seeing who they are. Only each account's latest sign-in is stored, so sign-ins show once per account."
    >
      <ActivityFeed excludeStaff={d.excludeStaff} pageSize={25} paged />
    </Panel>
  );
}

function ActivityFeed({ excludeStaff, pageSize, paged }: { excludeStaff: boolean; pageSize: number; paged: boolean }) {
  // Remount on a staff-switch change so the first page loads fresh.
  return <ActivityList key={String(excludeStaff)} excludeStaff={excludeStaff} pageSize={pageSize} paged={paged} />;
}

function ActivityList({ excludeStaff, pageSize, paged }: { excludeStaff: boolean; pageSize: number; paged: boolean }) {
  const [items, setItems] = useState<AdminActivity["items"]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [kinds, setKinds] = useState<Set<string>>(new Set());

  const receive = (page: AdminActivity, replace: boolean) => {
    setItems((prev) => (replace ? page.items : [...prev, ...page.items]));
    setNext(page.next_before);
    setState("ready");
  };
  const fail = (e: unknown) => {
    setError(isApiError(e) ? e.message : "Could not load activity.");
    setState("error");
  };

  useEffect(() => {
    let live = true;
    adminActivity({ excludeStaff, limit: pageSize })
      .then((page) => live && receive(page, true))
      .catch((e) => live && fail(e));
    return () => {
      live = false;
    };
  }, [excludeStaff, pageSize]);

  const loadMore = () => {
    if (!next) return;
    setState("loading");
    adminActivity({ before: next, excludeStaff, limit: pageSize })
      .then((page) => receive(page, false))
      .catch(fail);
  };

  const shown = kinds.size ? items.filter((x) => kinds.has(x.kind)) : items;
  const toggle = (k: string) =>
    setKinds((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <div>
      {paged && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by event type">
          {Object.entries(KIND_LABEL).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kinds.has(k)}
              onClick={() => toggle(k)}
              className={cn("rounded-full border px-3 py-1 text-sm", kinds.has(k) ? "border-fg bg-fg text-bg" : "border-line-strong text-fg-soft hover:border-fg")}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {state === "error" && items.length === 0 ? (
        <p className="text-sm text-bad" role="alert">
          {error}
        </p>
      ) : state === "loading" && items.length === 0 ? (
        <p className="text-sm text-fg-muted">Loading activity…</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-fg-muted">{items.length ? "No loaded events of this type. Load more to look further back." : "No activity yet."}</p>
      ) : (
        <ol className="divide-y divide-line">
          {shown.map((x, k) => (
            <li key={`${x.at}-${x.kind}-${k}`} className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm sm:grid-cols-[9.5rem_8.5rem_5.5rem_1fr]">
              <time className="text-fg-muted tabular-nums" dateTime={x.at} title={x.at}>
                {istTime(x.at)}
              </time>
              <span className={cn("w-fit rounded px-1.5 py-0.5 text-xs font-semibold", KIND_STYLE[x.kind] ?? "bg-surface-3 text-fg-muted")}>{KIND_LABEL[x.kind]}</span>
              <span className="font-mono text-xs text-fg-muted max-sm:col-start-1">{x.who ?? "—"}</span>
              <span className="min-w-0 break-words max-sm:col-start-2">{x.detail}</span>
            </li>
          ))}
        </ol>
      )}
      {paged && next && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={loadMore} disabled={state === "loading"} aria-busy={state === "loading"}>
            {state === "loading" ? "Loading…" : "Load older activity"}
          </Button>
          <span className="ml-3 text-sm text-fg-muted">{fmt(items.length)} events loaded</span>
        </div>
      )}
      {state === "error" && items.length > 0 && (
        <p className="mt-2 text-sm text-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ================================================================== AD REVENUE (ADSENSE) */

/** Money in the AdSense reporting currency (decimal units, not paise). */
function adMoney(v: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: v && v < 100 ? 2 : 0, maximumFractionDigits: 2 }).format(v);
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

const SITE_STATE: Record<string, string> = {
  READY: "Ready (ads serving)",
  GETTING_READY: "Getting ready (under review)",
  REQUIRES_REVIEW: "Requires review",
  NEEDS_ATTENTION: "Needs attention",
};

function AdsPanel({ l, paymentsMonthPaise }: { l: Loaded<AdminAds>; paymentsMonthPaise: number }) {
  const a = l.value;
  if (!a) return <Pending l={l} what="Ad revenue" />;
  const site = a.sites.find((s) => s.domain.replace(/^www./, "") === "tabbyprep.in") ?? a.sites[0];
  const combined = a.currency === "INR" ? inr(paymentsMonthPaise + Math.round(a.month_to_date.earnings * 100)) : null;
  return (
    <Panel
      title="Ad revenue (AdSense)"
      description={
        <>
          Estimated earnings as AdSense reports them (final figures are confirmed by Google after the month ends). Plus users and exam screens never see ads. ·{" "}
          <a className="underline" href="https://adsense.google.com/adsense/" target="_blank" rel="noreferrer">
            Open AdSense
          </a>
        </>
      }
    >
      {!a.available ? (
        <div className="rounded-xl border border-line p-4 text-sm">
          <p className="font-medium">Not connected yet</p>
          <p className="mt-1 text-fg-muted">{a.note}</p>
        </div>
      ) : (
        <>
          {site && (
            <p className="mb-4 text-sm text-fg-muted">
              Site <span className="text-fg">{site.domain}</span>: <span className={cn("font-medium", site.state === "READY" ? "text-ok" : "text-review")}>{SITE_STATE[site.state] ?? site.state}</span>
            </p>
          )}
          <KpiGrid>
            <Kpi label="Ad earnings today" value={adMoney(a.today.earnings, a.currency)} current={a.today.earnings} previous={a.yesterday.earnings} vs="yesterday" />
            <Kpi label="Ad earnings this month" value={adMoney(a.month_to_date.earnings, a.currency)} hint={combined ? `Payments + ads this month: ${combined}` : undefined} />
            <Kpi label="Ad earnings, 30 days" value={adMoney(a.last_30_days.earnings, a.currency)} hint={`${fmt(a.last_30_days.clicks)} clicks · ${fmt(a.last_30_days.impressions)} impressions`} />
            <Kpi label="Page RPM, 30 days" value={adMoney(a.last_30_days.page_rpm, a.currency)} hint={`Per 1,000 ad page views · ${fmt(a.last_30_days.page_views)} page views`} />
          </KpiGrid>
          <div className="mt-8">
            <TimeSeries
              title="Ad earnings per day"
              question="Is ad revenue growing with traffic?"
              days={a.daily.map((x) => x.day)}
              series={[{ label: "Earnings", values: a.daily.map((x) => x.earnings), color: C.green }]}
              format={(n) => adMoney(n, a.currency)}
              summary={adMoney(a.last_30_days.earnings, a.currency)}
            />
          </div>
        </>
      )}
    </Panel>
  );
}

/* ================================================================== GOOGLE SEARCH */

function SearchPanel({ l }: { l: Loaded<AdminSearch> }) {
  const search = l.value;
  if (!search) return <Pending l={l} what="Google Search" />;
  const consoleUrl = `https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(search.property)}`;
  return (
    <Panel
      title="Acquisition: Google Search"
      description={
        <>
          Search Console · {search.range.start} to {search.range.end} (Google reports with a 2–3 day delay) ·{" "}
          <a className="underline" href={consoleUrl} target="_blank" rel="noreferrer">
            Open Search Console
          </a>
        </>
      }
    >
      {!search.available ? (
        <div className="rounded-xl border border-line p-4 text-sm">
          <p className="font-medium">Not connected yet</p>
          <p className="mt-1 text-fg-muted">{search.note}</p>
          {search.service_account && (
            <p className="mt-2 text-fg-muted">
              In Search Console: Settings → Users and permissions → Add user → <code className="rounded bg-surface-2 px-1">{search.service_account}</code>, permission Restricted. The
              data appears here within an hour.
            </p>
          )}
        </div>
      ) : (
        <>
          <KpiGrid>
            <Kpi label="Clicks from Google" value={fmt(search.totals.clicks)} hint="People who opened the site from a search" />
            <Kpi label="Impressions" value={fmt(search.totals.impressions)} hint="Times the site appeared in results" />
            <Kpi label="Click-through rate" value={pct(search.totals.ctr)} />
            <Kpi label="Average position" value={search.totals.position ? search.totals.position.toFixed(1) : "—"} hint="1 = top result" />
          </KpiGrid>
          <div className="mt-8">
            <TimeSeries
              title="Clicks and impressions per day"
              question="Is search bringing more people?"
              days={search.daily.map((x) => x.day)}
              series={[
                { label: "Impressions", values: search.daily.map((x) => x.impressions), color: C.blue },
                { label: "Clicks", values: search.daily.map((x) => x.clicks), color: C.primary, kind: "line" },
              ]}
            />
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <SearchTable title="Top searches" rows={search.queries} />
            <SearchTable title="Top pages" rows={search.pages} link />
          </div>
        </>
      )}
    </Panel>
  );
}

function SearchTable({ title, rows, link }: { title: string; rows: AdminSearch["queries"]; link?: boolean }) {
  return (
    <div className="min-w-0">
      <h3 className="text-base font-medium">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">No data yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">{link ? "Page" : "Search"}</th>
                <th className="py-2 pr-3 text-right font-medium">Clicks</th>
                <th className="py-2 pr-3 text-right font-medium">Impr.</th>
                <th className="py-2 text-right font-medium">Pos.</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 15).map((r) => (
                <tr key={r.key} className="border-t border-line">
                  <td className="max-w-[18rem] truncate py-2 pr-3" title={r.key}>
                    {link ? (
                      <a className="underline-offset-2 hover:underline" href={r.key} target="_blank" rel="noreferrer">
                        {r.key.replace(/^https?:\/\/[^/]+/, "")}
                      </a>
                    ) : (
                      r.key
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.clicks)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{fmt(r.impressions)}</td>
                  <td className="py-2 text-right tabular-nums">{r.position.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
