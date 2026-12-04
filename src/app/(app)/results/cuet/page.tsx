import { Suspense } from "react";
import { CuetResultsEntry } from "@/components/cuet/app/Results";
import { PageSkeleton } from "@/components/ui/Primitives";

export const metadata = { title: "CUET UG results" };

export default function CuetResultsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CuetResultsEntry />
    </Suspense>
  );
}
