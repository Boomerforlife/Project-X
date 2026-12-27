import { PlusFeatureSchema, type PlusFeature } from "@projectx/contracts";
import { isApiError } from "@/lib/api/errors";

/** Thrown when the API answers 403 PREMIUM_REQUIRED: the screen opens the upgrade window for that feature. */
export class PlusFeatureError extends Error {
  constructor(readonly feature: PlusFeature) {
    super("Tabby Plus required");
    this.name = "PlusFeatureError";
  }
}

/** The Plus feature a refused request was for, or null when the error is something else. */
export function plusFeatureOf(e: unknown): PlusFeature | null {
  if (!isApiError(e) || e.status !== 403) return null;
  const d = e.details as { reason?: string; feature?: string } | undefined;
  if (d?.reason !== "PREMIUM_REQUIRED") return null;
  const f = PlusFeatureSchema.safeParse(d.feature);
  return f.success ? f.data : null;
}
