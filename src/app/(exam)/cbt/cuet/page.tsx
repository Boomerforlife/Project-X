import { Suspense } from "react";
import { CuetMockEntry } from "@/components/cuet/app/MockExam";
import { QuietLoading } from "@/components/cuet/app/ui";

export const metadata = { title: "CUET UG mock test" };

export default function CuetMockPage() {
  return (
    <Suspense fallback={<QuietLoading label="Loading your mock test" />}>
      <CuetMockEntry />
    </Suspense>
  );
}
