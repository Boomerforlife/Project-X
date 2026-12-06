import { Suspense } from "react";
import { CuetPracticeEntry } from "@/components/cuet/app/LearningPlayer";
import { QuietLoading } from "@/components/cuet/app/ui";

export const metadata = { title: "CUET UG practice" };

export default function CuetPracticeSessionPage() {
  return (
    <Suspense fallback={<QuietLoading label="Loading your practice session" />}>
      <CuetPracticeEntry />
    </Suspense>
  );
}
