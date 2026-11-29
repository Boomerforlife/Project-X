/**
 * Freemium policy: the one table of what each tier gets. Numbers come from config (env), so limits change without
 * code changes; feature membership changes here, in one place.
 *
 * Enforcement stays on the server where each feature is served (problems/access.ts, billing quota, plans routes).
 * This module describes that same policy for clients (GET /entitlements) and for new code paths.
 */
import type { Entitlements, FeatureKey } from '@projectx/contracts';
import type { AppConfig } from '../config';

export type Tier = 'FREE' | 'PLUS';

export const ALL_FEATURES: readonly FeatureKey[] = [
  'ad_free',
  'cbt_unlimited',
  'premium_problems',
  'unlimited_variants',
  'solution_extras',
  'study_plan',
  'study_plan_full',
  'diagnostic_full_report',
];

/**
 * Free keeps the core loop: the question bank within limits, step-by-step solutions, the diagnostic and its summary, progress.
 * Study plans of any length are Tabby Plus (owner decision 2026-11-29).
 */
const FREE: ReadonlySet<FeatureKey> = new Set<FeatureKey>();
const PLUS: ReadonlySet<FeatureKey> = new Set<FeatureKey>(ALL_FEATURES);

export function hasFeature(tier: Tier, feature: FeatureKey): boolean {
  return (tier === 'PLUS' ? PLUS : FREE).has(feature);
}

export interface PlanLimits {
  maxDays: number;
  maxDailyMinutes: number;
}

/** The longest plan / most minutes a day this tier may create: Plus gets the largest the plan builder offers, free gets none. */
export function planLimits(tier: Tier): PlanLimits {
  return tier === 'PLUS' ? { maxDays: 30, maxDailyMinutes: 120 } : { maxDays: 0, maxDailyMinutes: 0 };
}

export function buildEntitlements(input: {
  tier: Tier;
  plusUntil: Date | null;
  config: AppConfig;
  fullPapersUsed: number;
  fullPapersRewarded: number;
}): Entitlements {
  const { tier, config } = input;
  const features = Object.fromEntries(ALL_FEATURES.map((f) => [f, hasFeature(tier, f)])) as Entitlements['features'];
  const limits = planLimits(tier);
  return {
    tier,
    plus_until: tier === 'PLUS' && input.plusUntil ? input.plusUntil.toISOString() : null,
    features,
    limits: {
      // No paywall exists while payments are off, so there is nothing to limit (same rule as the billing quota).
      full_papers_per_month: tier === 'PLUS' || !config.billingEnabled ? null : config.FREE_FULL_PAPERS_PER_MONTH + input.fullPapersRewarded,
      full_papers_used: input.fullPapersUsed,
      full_papers_rewarded: input.fullPapersRewarded,
      variants_per_problem: tier === 'PLUS' ? null : config.FREE_VARIANTS_PER_PROBLEM,
      plan_max_days: limits.maxDays,
      plan_max_daily_minutes: limits.maxDailyMinutes,
    },
    ads: {
      eligible: tier === 'FREE' && config.ADS_ENABLED,
      rewarded_enabled: tier === 'FREE' && config.ADS_ENABLED && config.REWARDED_ADS_ENABLED && config.billingEnabled,
    },
    payments_enabled: config.billingEnabled,
  };
}
