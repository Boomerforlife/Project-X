import Link from "next/link";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { PaperTileStatus } from "@/components/pyq/PaperActions";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import type { PredictedPaper } from "@/lib/data";
import { routes } from "@/lib/routes";

/** "Paper 01" from the slug's last two digits. */
export const paperNumber = (slug: string) => slug.slice(-2);

export function PredictedPaperCard({ paper: p }: { paper: PredictedPaper }) {
  return (
    <li className={cn("relative flex h-full flex-col rounded-xl border bg-surface p-5 transition-colors", p.plus ? "plus-tint border-line hover:border-plus" : "border-line-strong hover:border-fg")}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-pixel text-xs uppercase tracking-widest text-fg-muted">Paper {paperNumber(p.slug)}</span>
        {p.plus ? <PlusBadge /> : <span className="pixel-corners inline-flex h-5 items-center bg-surface-3 px-1.5 font-pixel text-[9px] uppercase tracking-wider">Free</span>}
      </div>
      <h3 className="mt-3 text-lg font-semibold leading-snug">
        <Link
          href={routes.predictedPaper(p.slug)}
          className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-fg"
        >
          {p.title}
        </Link>
      </h3>
      <p className="mt-2 text-sm text-fg-muted">{p.summary}</p>
      <p className="mt-3 text-sm tabular-nums">
        {p.questionCount} questions · {p.durationMin} min · 300 marks
      </p>
      <div className="mt-auto">
        <PaperTileStatus slug={p.slug} idle="Original practice paper, not an official one" />
        <span aria-hidden className="mt-3 inline-flex items-center gap-1.5 text-sm text-fg-soft">
          See what&rsquo;s in it <Icon name="arrowRight" className="size-3.5" />
        </span>
      </div>
    </li>
  );
}
