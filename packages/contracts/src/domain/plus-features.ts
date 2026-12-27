import { z } from '@hono/zod-openapi';

/**
 * The one list of what Tabby Plus unlocks. The API names the feature in every 403 PREMIUM_REQUIRED
 * (`details.feature`), and the web picks the matching upgrade message from it, so the two cannot drift apart.
 * Whether a viewer HAS Plus is decided on the server only (billing_entitlements, checked per request).
 */
export const PlusFeatureSchema = z
  .enum([
    'predicted_papers',
    'pattern_notebook',
    'mistake_notebook',
    'study_plan',
    'paper_analysis',
    'full_papers',
    'premium_problems',
  ])
  .openapi('PlusFeature');
export type PlusFeature = z.infer<typeof PlusFeatureSchema>;
