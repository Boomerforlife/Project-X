import Link from "next/link";
import { Suspense } from "react";
import { PracticeHubPage } from "@/components/app/PracticeHub";
import { PageSkeleton } from "@/components/ui/Primitives";

export const metadata = { title: "All questions" };

export default function PracticePage() {
  return (
    <>
      <Suspense fallback={<PageSkeleton />}>
        <PracticeHubPage />
      </Suspense>
      {/* CUET UG entry point (the bottom tabs are an owner decision; this is the one quiet link from Practice). */}
      <p className="mx-auto max-w-6xl px-4 pb-6 text-sm text-fg-muted sm:px-6">
        Preparing for CUET UG?{" "}
        <Link href="/dashboard/cuet/" className="inline-flex min-h-11 items-center text-fg underline underline-offset-4">
          Open your CUET UG practice
        </Link>
      </p>
    </>
  );
}
