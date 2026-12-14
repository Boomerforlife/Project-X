import { cacheLife, cacheTag } from "next/cache";
import { plans } from "@/lib/api/billing";

/** The free monthly full-paper allowance, from the API; null (so pages claim no number) when it cannot be read. */
export async function freeAllowance(): Promise<number | null> {
  "use cache";
  // A server setting that rarely changes: an hour keeps the pages that quote it on their normal hourly refresh.
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });
  cacheTag("web", "billing:plans");
  return (await plans())?.free.full_papers_per_month ?? null;
}
