import { PageSkeleton } from "@/components/ui/Primitives";
import { Reassurance } from "@/components/ui/Reassurance";

export default function Loading() {
  return (
    <>
      <PageSkeleton />
      <div className="mx-auto max-w-6xl px-4 pb-8 text-center sm:px-6">
        <Reassurance delayMs={1200} />
      </div>
    </>
  );
}
