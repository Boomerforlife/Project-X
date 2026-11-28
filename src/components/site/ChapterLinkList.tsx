import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { SUBJECT_STYLE } from "@/lib/subjects";

export type ChapterLinkItem = {
  slug: string;
  href: string;
  name: string;
  /** Published question count; 0 renders the dimmer "Soon" state. */
  count: number;
  /** Secondary lines (detailed variant only). */
  summary?: string;
  topics?: string;
  /** Extra content under the text, e.g. a progress bar. */
  extra?: ReactNode;
};

/**
 * Shared chapter list for the hub and subject pages: name left, count right (tabular, muted),
 * subject accent only as a small dot and a hover/focus bar. Whole row is the link.
 */
export function ChapterLinkList({
  subject,
  items,
  variant = "compact",
  className,
}: {
  subject: keyof typeof SUBJECT_STYLE;
  items: ChapterLinkItem[];
  variant?: "compact" | "detailed";
  className?: string;
}) {
  const style = SUBJECT_STYLE[subject];
  // The subject page keeps chapter names as h3 headings for document outline.
  const NameTag = variant === "detailed" ? "h3" : "span";
  return (
    <ul className={cn("grid items-stretch gap-x-8 sm:grid-cols-2", variant === "compact" && "lg:grid-cols-3", className)}>
      {items.map((c) => {
        const live = c.count > 0;
        return (
          <li key={c.slug} className="border-b border-line">
            <Link
              href={c.href}
              className="group relative flex h-full min-h-14 items-start justify-between gap-4 rounded-sm px-3 py-3.5 outline-none transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-fg motion-reduce:transition-none"
            >
              <span
                aria-hidden
                className={cn("absolute inset-y-2 left-0 w-0.5 rounded-full opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none", style.bg)}
              />
              <span className="min-w-0 flex-1">
                <NameTag className={cn("block text-balance text-sm leading-snug", variant === "detailed" && "text-base font-semibold", live ? "text-fg-soft group-hover:text-fg" : "text-fg-subtle")}>
                  {c.name}
                </NameTag>
                {c.summary && <span className="mt-1.5 block text-sm leading-relaxed text-fg-muted">{c.summary}</span>}
                {c.topics && <span className="mt-1.5 block text-xs leading-relaxed text-fg-subtle">{c.topics}</span>}
                {c.extra}
              </span>
              <span className={cn("flex shrink-0 items-center gap-1.5 whitespace-nowrap pt-0.5 text-xs tabular-nums", live ? "text-fg-muted" : "text-fg-subtle")}>
                {live && <span aria-hidden className={cn("size-1.5 rounded-full", style.bg)} />}
                {live ? (variant === "detailed" ? `${c.count} question${c.count === 1 ? "" : "s"}` : `${c.count} Q`) : variant === "detailed" ? "Coming soon" : "Soon"}
                <span aria-hidden className="-ml-0.5 w-0 overflow-hidden opacity-0 transition-all group-hover:ml-0 group-hover:w-3 group-hover:opacity-100 motion-reduce:transition-none">
                  →
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
