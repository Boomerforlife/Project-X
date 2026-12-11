/**
 * Referrals ("invite a friend"): migration 0037, apps/api/src/referrals.
 *
 * Meaning of the words used here (the API and the web use them the same way):
 *  - joined:    a new account entered the student's code (status PENDING until it qualifies).
 *  - qualified: that friend practised enough (rules.min_attempts answers over rules.min_active_days days). Both get Plus days.
 *  - capped:    the friend qualified but the referrer was over the monthly or yearly cap, so only the friend got days.
 * Referrers never see who their friends are: counts only (students are often minors).
 */
import { z } from '@hono/zod-openapi';
import { TsSchema, UuidSchema } from '../primitives';

/** Codes are 6-12 upper-case letters/digits; the API upper-cases and strips spaces and dashes before checking. */
export const ReferralCodeSchema = z.string().regex(/^[A-Z0-9]{6,12}$/).openapi('ReferralCode', { example: 'K7Q2MX' });

export const ReferralRulesSchema = z
  .object({
    reward_days: z.int().describe('Plus days the referrer gets when a friend qualifies'),
    friend_days: z.int().describe('Plus days the friend gets when they qualify'),
    min_attempts: z.int().describe('Answers the friend must submit'),
    min_active_days: z.int().describe('Distinct days (IST) the friend must practise on'),
    monthly_cap: z.int().describe('Most rewarded referrals per referrer per calendar month (IST)'),
    yearly_days_cap: z.int().describe('Most Plus days a referrer can earn from referrals in 365 days'),
    claim_window_days: z.int().describe('A code can only be entered this many days after sign-up'),
  })
  .openapi('ReferralRules');
export type ReferralRules = z.infer<typeof ReferralRulesSchema>;

export const ReferralStatusSchema = z.enum(['PENDING', 'QUALIFIED', 'REJECTED']).openapi('ReferralStatus');

export const ReferralMeSchema = z
  .object({
    /** False when the feature is switched off: the web shows nothing. Every other field is then empty. */
    enabled: z.boolean(),
    code: ReferralCodeSchema.nullable(),
    rules: ReferralRulesSchema,
    invited: z.object({
      joined: z.int(),
      pending: z.int(),
      qualified: z.int(),
      capped: z.int(),
      days_earned: z.int(),
    }),
    rewarded_this_month: z.int(),
    days_earned_last_365: z.int(),
    /** Set when this student was invited by someone: their own progress towards the friend reward. */
    as_friend: z
      .object({
        status: ReferralStatusSchema,
        attempts: z.int(),
        active_days: z.int(),
        reward_days: z.int(),
        qualified_at: TsSchema.nullable(),
      })
      .nullable(),
    /** True while this account may still enter a friend's code (new account, not referred yet). */
    can_claim: z.boolean(),
  })
  .openapi('ReferralMe');
export type ReferralMe = z.infer<typeof ReferralMeSchema>;

export const ClaimReferralBody = z
  .object({ code: z.string().min(1).max(24) })
  .openapi('ClaimReferralBody');
export type ClaimReferralBody = z.infer<typeof ClaimReferralBody>;

/** Reasons the API gives (error.details.reason) when a claim is refused. */
export const ReferralClaimRefusalSchema = z
  .enum([
    'REFERRAL_DISABLED',
    'REFERRAL_CODE_INVALID',
    'REFERRAL_SELF',
    'REFERRAL_ALREADY_REFERRED',
    'REFERRAL_ACCOUNT_TOO_OLD',
    'REFERRAL_EMAIL_USED',
  ])
  .openapi('ReferralClaimRefusal');
export type ReferralClaimRefusal = z.infer<typeof ReferralClaimRefusalSchema>;

// ---- admin (account ids and counts only: the admin overview shows no student names or emails)

export const AdminReferralSchema = z
  .object({
    id: UuidSchema,
    referrer_id: UuidSchema.nullable(),
    referee_id: UuidSchema,
    code: z.string(),
    status: ReferralStatusSchema,
    referrer_reward: z.enum(['GRANTED', 'CAPPED']).nullable(),
    referee_attempts: z.int(),
    referee_active_days: z.int(),
    created_at: TsSchema,
    qualified_at: TsSchema.nullable(),
    rejected_at: TsSchema.nullable(),
    reject_reason: z.string().nullable(),
  })
  .openapi('AdminReferral');
export type AdminReferral = z.infer<typeof AdminReferralSchema>;

export const AdminReferralsSchema = z
  .object({
    enabled: z.boolean(),
    rules: ReferralRulesSchema,
    summary: z.object({
      codes: z.int(),
      joined: z.int(),
      pending: z.int(),
      qualified: z.int(),
      rejected: z.int(),
      days_granted: z.int(),
    }),
    top_referrers: z.array(
      z.object({ user_id: UuidSchema, joined: z.int(), qualified: z.int(), rejected: z.int() }),
    ),
    recent: z.array(AdminReferralSchema),
  })
  .openapi('AdminReferrals');
export type AdminReferrals = z.infer<typeof AdminReferralsSchema>;

export const RejectReferralBody = z
  .object({ reason: z.string().trim().min(3).max(200) })
  .openapi('RejectReferralBody');
export type RejectReferralBody = z.infer<typeof RejectReferralBody>;

export const ReferralSweepResultSchema = z
  .object({ checked: z.int(), qualified: z.int() })
  .openapi('ReferralSweepResult');
export type ReferralSweepResult = z.infer<typeof ReferralSweepResultSchema>;
