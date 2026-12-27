import { cn } from "@/lib/cn";
import type { PublicContentBlock } from "@/contracts";
import { originalParts } from "./originals";

/**
 * "View original" for questions transcribed from a scanned paper. A native <details>, so it works without JavaScript;
 * the images are lazy and sit in a closed element, so the browser only fetches them when the student opens it.
 * Renders nothing for questions that were never transcribed.
 */
export function ViewOriginal({
  stem,
  options,
  className,
}: {
  stem?: readonly PublicContentBlock[];
  options: readonly { id: string; blocks?: readonly PublicContentBlock[] }[];
  className?: string;
}) {
  const parts = originalParts(stem, options);
  if (parts.length === 0) return null;
  return (
    <details className={cn("group", className)}>
      <summary className="inline-flex cursor-pointer max-sm:min-h-11 list-none items-center gap-1.5 rounded text-xs text-fg-muted select-none hover:text-fg [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="font-pixel text-[0.6rem] transition-transform group-open:rotate-90">
          ▶
        </span>
        <span className="underline decoration-line-strong underline-offset-4 group-open:no-underline">
          <span className="group-open:hidden">View original question</span>
          <span className="hidden group-open:inline">Hide original question</span>
        </span>
      </summary>
      <div className="mt-3 space-y-2 rounded-md border border-line bg-white p-3">
        {parts.map(({ label, image }, i) => (
          <div key={i} className="flex items-start gap-3">
            {label && <span className="mt-1 w-5 shrink-0 text-sm font-semibold text-neutral-600">{label}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element -- remote public asset URL; dimensions come from the API */}
            <img
              src={image.url}
              alt={label ? `Option ${label} as printed in the paper` : "The question as printed in the paper"}
              width={image.width ?? undefined}
              height={image.height ?? undefined}
              loading="lazy"
              decoding="async"
              className="h-auto max-w-full"
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-fg-subtle">
        The text above was transcribed from this cut-out of the question paper. If a symbol looks wrong, trust the original and
        report the question.
      </p>
    </details>
  );
}
