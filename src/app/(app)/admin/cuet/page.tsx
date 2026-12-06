import { Suspense } from "react";
import { CuetAdmin } from "@/components/admin/cuet/CuetAdmin";
import { PageSkeleton } from "@/components/ui/Primitives";

// Private admin tool: the (app) layout already sets noindex; the API enforces reviewer/admin roles.
export const metadata = { title: "CUET UG admin" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CuetAdmin />
    </Suspense>
  );
}
