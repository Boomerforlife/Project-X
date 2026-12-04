import { Suspense } from "react";
import { CuetDashboardEntry } from "@/components/cuet/app/Dashboard";
import { DashboardSkeleton } from "@/components/ui/Primitives";

export const metadata = { title: "CUET UG" };

export default function CuetDashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <CuetDashboardEntry />
    </Suspense>
  );
}
