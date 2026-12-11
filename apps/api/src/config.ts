import { z } from '@hono/zod-openapi';

const bool = z
  .union([z.boolean(), z.string()])
  .transform((v) => (typeof v === 'boolean' ? v : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())));

const EnvSchema = z.object({
  APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DB_DRIVER: z.enum(['pglite', 'postgres']).default('pglite'),
  DATABASE_URL: z.string().optional(),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  PGLITE_DATA_DIR: z.string().default('.local/pglite'),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_JWT_ISSUER: z.string().optional(),
  AUTH_MODE: z.enum(['jwks', 'hs256', 'test']).default('jwks'),
  SUPABASE_JWT_SECRET: z.string().optional(),
  TEST_JWT_SECRET: z.string().optional(),
  CORS_ALLOWED_ORIGINS: z.string().default(''),
  ENABLE_API_DOCS: bool.default(false),
  PUBLIC_ASSETS_BASE_URL: z.string().default('http://localhost:8787/__local/public'),
  FILES_BASE_URL: z.string().default('http://localhost:8787/api/v1/files'),
  STORAGE_DRIVER: z.enum(['local', 'gcs']).default('local'),
  GCS_BUCKET_SOURCE_DOCS: z.string().optional(),
  GCS_BUCKET_PUBLIC_ASSETS: z.string().optional(),
  GCS_BUCKET_USER_UPLOADS: z.string().optional(),
  LOCAL_STORAGE_DIR: z.string().default('.local/storage'),
  SIGNING_SECRET: z.string().default(''),
  IP_HASH_SECRET: z.string().default(''),
  WEB_REVALIDATE_URL: z.string().url().optional(),
  // Trimmed: a secret saved with a trailing CR/LF (Windows) can never be sent in a header (2026-11-20 incident).
  WEB_REVALIDATE_SECRET: z.string().trim().optional(),
  RATE_LIMIT_DRIVER: z.enum(['memory', 'noop']).default('memory'),
  API_VERSION: z.string().default('0.1.0'),
  // ---- billing (Tabby Plus, Razorpay one-time Orders). Disabled unless all three Razorpay values are set.
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  BILLING_ALLOW_LIVE: bool.default(false),
  FREE_FULL_PAPERS_PER_MONTH: z.coerce.number().int().min(0).max(100).default(2),
  // Problem set: distinct variants per problem a free user can open; Plus is unlimited.
  FREE_VARIANTS_PER_PROBLEM: z.coerce.number().int().min(1).max(50).default(3),
  // Free "basic" study plan: the longest plan and the most minutes a day a free user may create. Plus has no cap.
  // ---- ads. ADS_ENABLED: free users are eligible for display ads (the web still needs its AdSense ids to show any).
  // REWARDED_ADS_ENABLED: issue rewarded-ad nonces / accept claims (needs Google Ad Manager rewarded unit on the web).
  ADS_ENABLED: bool.default(true),
  REWARDED_ADS_ENABLED: bool.default(false),
  WEB_BASE_URL: z.string().url().optional(),
  // ---- referrals (migration 0037). Off unless REFERRALS_ENABLED; the numbers are the rules shown to students.
  REFERRALS_ENABLED: bool.default(false),
  REFERRAL_REWARD_DAYS: z.coerce.number().int().min(1).max(60).default(7),
  REFERRAL_FRIEND_DAYS: z.coerce.number().int().min(0).max(60).default(7),
  REFERRAL_MIN_ATTEMPTS: z.coerce.number().int().min(1).max(500).default(20),
  REFERRAL_MIN_ACTIVE_DAYS: z.coerce.number().int().min(1).max(30).default(2),
  REFERRAL_MONTHLY_CAP: z.coerce.number().int().min(0).max(100).default(5),
  REFERRAL_YEARLY_DAYS_CAP: z.coerce.number().int().min(0).max(366).default(60),
  REFERRAL_CLAIM_WINDOW_DAYS: z.coerce.number().int().min(1).max(90).default(7),
});

export type AppConfig = z.infer<typeof EnvSchema> & {
  corsOrigins: string[];
  jwtIssuer: string | null;
  billingEnabled: boolean;
};

/** Parse + validate environment. Throws with a readable message on invalid config. */
export function parseConfig(env: Record<string, unknown>): AppConfig {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(env)) if (typeof v === 'string' || typeof v === 'boolean' || typeof v === 'number') clean[k] = v === '' ? undefined : v;
  const parsed = EnvSchema.safeParse(clean);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    );
  }
  const c = parsed.data;
  const devLike = c.APP_ENV === 'development' || c.APP_ENV === 'test';
  if (c.AUTH_MODE === 'test' && !devLike) throw new Error('AUTH_MODE=test is only allowed when APP_ENV is development or test');
  if (c.STORAGE_DRIVER !== 'local' || !devLike) {
    for (const k of ['SIGNING_SECRET', 'IP_HASH_SECRET'] as const) {
      if (c[k].length < 32) throw new Error(`${k} (>= 32 chars) is required when STORAGE_DRIVER is gcs or APP_ENV is staging/production`);
    }
  }
  if (c.STORAGE_DRIVER === 'gcs') {
    for (const k of ['GCS_BUCKET_SOURCE_DOCS', 'GCS_BUCKET_PUBLIC_ASSETS', 'GCS_BUCKET_USER_UPLOADS'] as const) {
      if (!c[k]) throw new Error(`${k} is required when STORAGE_DRIVER=gcs`);
    }
  }
  if (c.AUTH_MODE === 'test' && !c.TEST_JWT_SECRET) throw new Error('AUTH_MODE=test requires TEST_JWT_SECRET');
  if (c.AUTH_MODE === 'hs256' && !c.SUPABASE_JWT_SECRET) throw new Error('AUTH_MODE=hs256 requires SUPABASE_JWT_SECRET');
  if (c.AUTH_MODE === 'jwks' && !c.SUPABASE_URL) throw new Error('AUTH_MODE=jwks requires SUPABASE_URL');
  if (c.WEB_REVALIDATE_URL && (c.WEB_REVALIDATE_SECRET ?? '').length < 32) {
    throw new Error('WEB_REVALIDATE_SECRET (>= 32 chars) is required when WEB_REVALIDATE_URL is set');
  }
  const rzp = [c.RAZORPAY_KEY_ID, c.RAZORPAY_KEY_SECRET, c.RAZORPAY_WEBHOOK_SECRET].filter(Boolean).length;
  if (rzp !== 0 && rzp !== 3) throw new Error('Billing needs all of RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET (or none)');
  if (c.RAZORPAY_KEY_ID?.startsWith('rzp_live_') && !c.BILLING_ALLOW_LIVE) {
    throw new Error('Live Razorpay keys are refused unless BILLING_ALLOW_LIVE=true (launch is test mode only)');
  }
  const issuer = c.SUPABASE_JWT_ISSUER ?? (c.SUPABASE_URL ? `${c.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1` : null);
  return {
    ...c,
    corsOrigins: c.CORS_ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    jwtIssuer: issuer,
    billingEnabled: rzp === 3,
  };
}

/** Secrets are never defaulted in the request path; dev/test entrypoints must supply them explicitly. */
export function requireSecret(config: Pick<AppConfig, 'SIGNING_SECRET' | 'IP_HASH_SECRET'>, name: 'SIGNING_SECRET' | 'IP_HASH_SECRET'): string {
  const v = config[name];
  if (!v) throw new Error(`${name} is not configured`);
  return v;
}
