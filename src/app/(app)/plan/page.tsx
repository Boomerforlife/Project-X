import { Suspense } from "react";
import { PlanEntry } from "@/components/app/PlanEntry";
import { PageSkeleton } from "@/components/ui/Primitives";

export const metadata = { title: "Study plan" };

export default function PlanPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanEntry />
    </Suspense>
  );
}
