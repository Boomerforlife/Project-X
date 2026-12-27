/**
 * Admin overview (GET /admin/metrics, Owner B 2026-11-28): one read-only snapshot for the /admin/ dashboard.
 * Aggregates only. No emails, names or user ids; student reports carry the question, never the author.
 */
import { z } from '@hono/zod-openapi';

const Count = z.int().nonnegative();
const Day = z.object({ day: z.string(), count: Count });
const Bucket = z.object({ key: z.string(), count: Count });

export const AdminMetricsSchema = z.object({
  generated_at: z.string(),
  window_days: z.int(),
  users: z.object({
    total: Count,
    new_7d: Count,
    new_30d: Count,
    active_1d: Count,
    active_7d: Count,
    active_30d: Count,
    onboarded: Count,
    email_unconfirmed: Count,
    with_password: Count,
    with_google: Count,
    admins: Count,
  }),
  activity: z.object({
    attempts_total: Count,
    attempts_7d: Count,
    attempts_30d: Count,
    correct_rate_30d: z.number().nullable(),
    sessions_total: Count,
    sessions_7d: Count,
    sessions_completed_30d: Count,
    sessions_by_mode_30d: z.array(Bucket),
    paper_sessions_total: Count,
    paper_sessions_completed: Count,
    bookmarks: Count,
    mistakes_open: Count,
    study_plans: Count,
  }),
  daily: z.object({
    signups: z.array(Day),
    attempts: z.array(Day),
    active_users: z.array(Day),
  }),
  content: z.object({
    published: Count,
    drafts: Count,
    archived: Count,
    in_sitemap: Count,
    papers: Count,
    by_exam_subject: z.array(z.object({ exam: z.string(), subject: z.string(), published: Count, draft: Count })),
    by_verification: z.array(Bucket),
    by_difficulty_published: z.array(Bucket),
    published_without_text: Count,
    paper_only_published: Count,
  }),
  billing: z.object({
    orders_by_status: z.array(Bucket),
    revenue_paise_total: Count,
    revenue_paise_30d: Count,
    refunded_paise_total: Count,
    plus_active: Count,
    last_paid_at: z.string().nullable(),
    last_webhook_at: z.string().nullable(),
    webhooks_unprocessed: Count,
  }),
  support: z.object({
    reports_open: Count,
    doubts_open: Count,
    /** Open reports only, newest first. */
    recent_reports: z.array(
      z.object({ id: z.string(), created_at: z.string(), question_slug: z.string().nullable(), exam: z.string().nullable(), reason: z.string(), excerpt: z.string() }),
    ),
  }),
  pipeline: z.object({
    jobs_by_status: z.array(Bucket),
    last_job_at: z.string().nullable(),
    ai_runs_30d: Count,
    ai_cost_usd_30d: z.number(),
    difficulty_by_source: z.array(Bucket),
  }),
  analytics_30d: z.array(z.object({ event: z.string(), count: Count })),
  database: z.object({ size_bytes: Count, last_migration: z.string().nullable() }),
}).openapi('AdminMetrics');
export type AdminMetrics = z.infer<typeof AdminMetricsSchema>;

/**
 * Admin service limits (GET /admin/limits): usage against the plan limits of each service we run.
 * Supabase has no public egress API, so egress is an estimate measured by the API (bytes read from Postgres).
 */
const Bytes = z.number().nonnegative();
export const AdminLimitsSchema = z.object({
  generated_at: z.string(),
  supabase: z.object({
    plan: z.string(),
    cycle_start: z.string(),
    cycle_end: z.string(),
    db_size_bytes: Bytes,
    db_limit_bytes: Bytes,
    mau: Count,
    mau_limit: Count,
    egress_limit_bytes: Bytes,
    read_bytes_est_cycle: Bytes,
    read_bytes_est_daily: z.array(z.object({ day: z.string(), bytes: Bytes })),
    dashboard_url: z.string(),
  }),
  gcp: z.object({
    available: z.boolean(),
    note: z.string().nullable(),
    services: z.array(z.object({
      name: z.string(),
      requests_30d: Count,
      instance_seconds_30d: z.number().nonnegative(),
      daily_requests: z.array(z.object({ day: z.string(), count: Count })),
    })),
    buckets: z.array(z.object({ name: z.string(), bytes: Bytes })),
    free_requests_per_month: Count,
    free_vcpu_seconds_per_month: Count,
  }),
}).openapi('AdminLimits');
export type AdminLimits = z.infer<typeof AdminLimitsSchema>;

/** Admin Google Search performance (GET /admin/search), from the Search Console API. Data lags about 2–3 days. */
const SearchRow = z.object({ key: z.string(), clicks: Count, impressions: Count, ctr: z.number(), position: z.number() });
export const AdminSearchSchema = z.object({
  generated_at: z.string(),
  available: z.boolean(),
  note: z.string().nullable(),
  property: z.string(),
  service_account: z.string().nullable(),
  range: z.object({ start: z.string(), end: z.string() }),
  totals: z.object({ clicks: Count, impressions: Count, ctr: z.number(), position: z.number() }),
  daily: z.array(z.object({ day: z.string(), clicks: Count, impressions: Count })),
  queries: z.array(SearchRow),
  pages: z.array(SearchRow),
  devices: z.array(SearchRow),
  countries: z.array(SearchRow),
}).openapi('AdminSearch');
export type AdminSearch = z.infer<typeof AdminSearchSchema>;

/**
 * Admin ad revenue (GET /admin/ads), from the AdSense Management API v2 for the TabbyPrep publisher account. Money is in
 * the account's reporting currency (`currency`, ISO 4217) as decimal units (e.g. 12.34 = ₹12.34), "estimated" exactly as
 * AdSense labels it: final earnings are confirmed by Google at month end. `available` is false until the AdSense
 * account is connected (OAuth refresh token stored as an API secret); `note` then says what is missing. `sites` gives
 * each site's AdSense approval state (READY, GETTING_READY, REQUIRES_REVIEW, NEEDS_ATTENTION).
 */
const Money = z.number().nonnegative();
const AdsTotals = z.object({
  earnings: Money,
  page_views: Count,
  impressions: Count,
  clicks: Count,
  /** Earnings per 1,000 page views, in `currency`. */
  page_rpm: Money,
});
export const AdminAdsSchema = z.object({
  generated_at: z.string(),
  available: z.boolean(),
  note: z.string().nullable(),
  account: z.string(),
  currency: z.string(),
  sites: z.array(z.object({ domain: z.string(), state: z.string() })),
  today: AdsTotals,
  yesterday: AdsTotals,
  month_to_date: AdsTotals,
  last_30_days: AdsTotals,
  daily: z.array(z.object({ day: z.string(), earnings: Money, page_views: Count, impressions: Count, clicks: Count })),
}).openapi('AdminAds');
export type AdminAds = z.infer<typeof AdminAdsSchema>;

/**
 * Admin insights (GET /admin/insights?range=&exclude_staff=): growth, sign-in, engagement, retention and revenue for one
 * date range, with the previous equivalent period for comparison. Days are Asia/Kolkata calendar days.
 * Aggregates only: no emails, names or user ids. A field is null when the data behind it is not recorded.
 */
export const AdminRangeSchema = z.enum(['7d', '30d', '90d', 'all']);
export type AdminRange = z.infer<typeof AdminRangeSchema>;
export const AdminInsightsQuery = z.object({
  range: AdminRangeSchema.default('30d'),
  exclude_staff: z.enum(['true', 'false']).default('false'),
});

const Paise = z.int().nonnegative();
const Rate = z.number().min(0).max(1).nullable();
const Compare = z.object({ current: Count, previous: Count.nullable() });
const PeriodSchema = z.object({
  start: z.string(),
  end: z.string(),
  registrations: Count,
  active_users: Count,
  new_active: Count,
  returning_active: Count,
  attempts: Count,
  correct_rate: Rate,
  sessions_started: Count,
  papers_started: Count,
  papers_submitted: Count,
  papers_abandoned: Count,
  paper_participants: Count,
  avg_paper_accuracy: Rate,
  paid_orders: Count,
  revenue_paise: Paise,
  refunded_paise: Paise,
  failed_orders: Count,
  plus_started: Count,
});
const Ranked = z.object({ key: z.string(), label: z.string(), attempts: Count, students: Count, correct_rate: Rate });

export const AdminInsightsSchema = z.object({
  generated_at: z.string(),
  timezone: z.string(),
  range: AdminRangeSchema,
  exclude_staff: z.boolean(),
  excluded_accounts: Count,
  /** What the platform records: features that need missing instrumentation are false and their fields null. */
  capabilities: z.object({
    last_sign_in: z.boolean(),
    auth_sessions: z.boolean(),
    sign_in_providers: z.boolean(),
    login_events: z.boolean(),
    question_views: z.boolean(),
  }),
  today: z.object({
    date: z.string(),
    registrations: Compare,
    active_users: Compare,
    attempts: Compare,
    papers_started: Compare,
    revenue_paise: Compare,
    /** Site visits and page views today vs yesterday (see `visits`). */
    visits: Compare,
    page_views: Compare,
  }),
  /**
   * Site traffic from the anonymous daily counters (POST /analytics/events, no user id, IP or cookie). A visit is the first
   * page a browser opens after 30 minutes away; page views count every page shown. Visitors with Do Not Track or Global
   * Privacy Control on, without JavaScript, and known bots are not counted, so these are a floor. `since` is the first
   * IST day with a counted visit (null until the first one).
   */
  visits: z.object({ since: z.string().nullable(), by_section: z.array(Bucket) }),
  users: z.object({
    total: Count,
    total_at_range_start: Count,
    signed_in_ever: Count.nullable(),
    never_signed_in: Count.nullable(),
    signed_in_today: Count.nullable(),
    signed_in_7d: Count.nullable(),
    signed_in_30d: Count.nullable(),
    signed_in_in_range: Count.nullable(),
    sessions_open: Count.nullable(),
    sessions_refreshed_60m: Count.nullable(),
    answering_15m: Count,
    /** Accounts that have answered at least one question, ever. */
    answered_ever: Count,
    by_provider: z.array(Bucket),
  }),
  /** DAU = distinct students who answered a question on the latest IST day; WAU 7 days; MAU 30 days. */
  active: z.object({ dau: Compare, wau: Compare, mau: Compare }),
  /** Registrations in the last 7 and 30 IST days (today included) against the 7 and 30 days before. */
  registrations: z.object({ d7: Compare, d30: Compare }),
  funnel: z.object({
    registered: Count,
    onboarded: Count,
    answered_once: Count,
    answered_two_days: Count,
    submitted_paper: Count,
    paid: Count,
  }),
  period: z.object({ current: PeriodSchema, previous: PeriodSchema.nullable() }),
  daily: z.array(z.object({
    day: z.string(),
    registrations: Count,
    active_users: Count,
    new_active: Count,
    returning_active: Count,
    attempts: Count,
    papers_started: Count,
    papers_submitted: Count,
    revenue_paise: Paise,
    visits: Count,
    page_views: Count,
    /** Browsers counted for the first time (no earlier visit stored in that browser): roughly new visitors. */
    new_visitors: Count,
  })),
  /** Weekly sign-up cohorts (weeks start Monday, IST): how many of each cohort answered a question in week 0, 1, 2… */
  retention: z.array(z.object({ week_start: z.string(), size: Count, active: z.array(Count) })),
  engagement: z.object({
    top_subjects: z.array(Ranked),
    top_chapters: z.array(Ranked),
    top_questions: z.array(Ranked),
    sessions_by_mode: z.array(Bucket),
    papers_in_progress: Count,
  }),
  revenue: z.object({
    gross_paise_total: Paise,
    refunded_paise_total: Paise,
    month_paise: Paise,
    prev_month_paise: Paise,
    recognised_paise_to_date: Paise,
    deferred_paise: Paise,
    paying_users: Count,
    plus_active: Count,
    plus_active_by_source: z.array(Bucket),
    plus_expiring_7d: Count,
    plus_expiring_30d: Count,
    plus_revoked: Count,
    expiry_by_month: z.array(Bucket),
    orders_by_status: z.array(Bucket),
    pending_orders: Count,
    last_failed_at: z.string().nullable(),
  }),
  content: z.object({
    total: Count,
    published: Count,
    by_exam: z.array(Bucket),
    by_chapter: z.array(z.object({ subject: z.string(), chapter: z.string(), published: Count, draft: Count })),
    published_with_answer: Count,
    published_without_answer: Count,
    published_without_solution: Count,
    published_without_chapter: Count,
    published_without_difficulty: Count,
    published_without_year: Count,
  }),
}).openapi('AdminInsights');
export type AdminInsights = z.infer<typeof AdminInsightsSchema>;

/** Admin activity feed (GET /admin/activity?before=&limit=): newest first. `who` is an anonymous tag, never a name. */
export const AdminActivityQuery = z.object({
  before: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
  exclude_staff: z.enum(['true', 'false']).default('false'),
});
export const AdminActivityKindSchema = z.enum([
  'signup', 'last_sign_in', 'paper_started', 'paper_submitted', 'order_paid', 'order_failed', 'plus_started', 'report',
]);
export const AdminActivitySchema = z.object({
  items: z.array(z.object({ at: z.string(), kind: AdminActivityKindSchema, who: z.string().nullable(), detail: z.string() })),
  next_before: z.string().nullable(),
}).openapi('AdminActivity');
export type AdminActivity = z.infer<typeof AdminActivitySchema>;

/**
 * Admin traffic and health (GET /admin/traffic) from Cloud Monitoring: requests by status class, 429s, latency and
 * error-log counts per Cloud Run service. Cloud Run records no route, so there is no per-endpoint breakdown.
 */
export const AdminTrafficSchema = z.object({
  generated_at: z.string(),
  available: z.boolean(),
  note: z.string().nullable(),
  services: z.array(z.object({
    name: z.string(),
    requests_today: Count,
    requests_yesterday: Count,
    requests_last_hour: Count,
    requests_7d: Count,
    status_7d: z.object({ s2xx: Count, s3xx: Count, s4xx: Count, s5xx: Count }),
    rate_limited_7d: Count,
    mean_ms_24h: z.number().nonnegative().nullable(),
    p95_ms_24h: z.number().nonnegative().nullable(),
  })),
  daily: z.array(z.object({ day: z.string(), service: z.string(), requests: Count, s4xx: Count, s5xx: Count, error_logs: Count })),
  recent_errors: z.object({
    available: z.boolean(),
    note: z.string().nullable(),
    items: z.array(z.object({ at: z.string(), service: z.string(), message: z.string() })),
  }),
}).openapi('AdminTraffic');
export type AdminTraffic = z.infer<typeof AdminTrafficSchema>;

/**
 * GET /admin/reports: open question reports with the sender's email, so an admin can reply. Kept apart from
 * /admin/metrics, which carries no personal data. `reporter_email` is null for reports sent while signed out.
 */
export const AdminReportsSchema = z.object({
  reports: z.array(
    z.object({
      id: z.string(), created_at: z.string(), question_slug: z.string().nullable(), exam: z.string().nullable(),
      reason: z.string(), note: z.string(), reporter_email: z.string().nullable(),
    }),
  ),
});
export type AdminReports = z.infer<typeof AdminReportsSchema>;
