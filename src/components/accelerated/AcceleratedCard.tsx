import Link from "next/link";
import { ReportPreview } from "@/components/app/diagnostic/ReportPreview";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelIcon } from "@/components/ui/PixelIcon";
import type { AcceleratedHighlights } from "@/lib/accelerated-highlights";
import { cn } from "@/lib/cn";
import { TabbyDialogue } from "./TabbyDialogue";

type Tool = { href: string; action: string };

/**
 * The Accelerated Learning card: a title, one main action, and the three tools side by side, each explained by a small
 * pixel drawing in its own colour. Home and /accelerated-learning/ share it, so they cannot drift.
 */
export function AcceleratedCard({
  as: Title,
  titleId,
  highlights: h,
  cta,
  secondary,
  papers,
  repeated,
  plan,
  unlocked = false,
}: {
  as: "h1" | "h2";
  titleId: string;
  highlights: AcceleratedHighlights;
  cta: Tool;
  secondary?: React.ReactNode;
  papers: Tool;
  repeated: Tool;
  plan: Tool;
  /** The viewer has Plus: no locks and no badges. */
  unlocked?: boolean;
}) {
  return (
    <div className="surface relative overflow-hidden rounded-2xl p-0">
      <Dots />
      <div className="relative grid gap-8 p-6 sm:p-8 md:grid-cols-[1fr_minmax(0,22rem)] md:items-center md:gap-10 lg:grid-cols-[1fr_minmax(0,25rem)]">
        <div className="min-w-0">
          <Title id={titleId} className="font-game text-5xl font-normal leading-[0.9] tracking-normal sm:text-[4rem]">
            Accelerated Learning
          </Title>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-fg-soft">See what JEE Main keeps asking, sit a full paper, then follow a plan made from your results.</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1">
            <ButtonLink href={cta.href} variant="plus" size="lg" pixel>
              {cta.action}
            </ButtonLink>
            {secondary}
          </div>
        </div>
        <TabbyDialogue highlights={h} />
      </div>
      <ul className="relative grid md:grid-cols-[1fr_1.25fr_1fr]">
        <ToolCell {...papers} tone="yellow" title="Predicted papers" body="Full-length practice papers, weighted by recent exams." art={<PapersArt count={h.paperCount} unlocked={unlocked} />} />
        <ToolCell
          {...repeated}
          tone="blue"
          title="Most repeated questions"
          plus={!unlocked}
          body={h.patternCount ? `${h.patternCount} question types across ${h.chapterCount} chapters, with the years they came up.` : "The question types that keep coming back, chapter by chapter."}
          art={<YearsArt h={h} />}
        />
        <ToolCell {...plan} tone="green" title="Study plan" plus={!unlocked} body="Daily tasks that start with your weakest chapters." art={<PlanArt />} />
      </ul>
    </div>
  );
}

/** NEET: the diagnostic and the plan, in the same card. The papers and question types are JEE Main only. */
export function DiagnosticCard({ titleId, cta, secondary, unlocked = false }: { titleId: string; cta: Tool; secondary?: React.ReactNode; unlocked?: boolean }) {
  return (
    <div className="surface relative grid gap-8 overflow-hidden rounded-2xl p-6 sm:p-8 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-12">
      <Dots />
      <div className="relative min-w-0">
        <h2 id={titleId} className="font-game text-5xl font-normal leading-[0.9] tracking-normal sm:text-[4rem]">
          Find your weak chapters
        </h2>
        <p className="mt-2 max-w-lg text-lg leading-relaxed text-fg-soft">
          One timed test with a question from every chapter shows where you stand. {unlocked ? "Your plan turns the result into daily tasks." : "The test is free; Plus turns the result into a day-by-day plan."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1">
          <ButtonLink href={cta.href} variant="plus" size="lg" pixel>
            {cta.action}
          </ButtonLink>
          {secondary}
        </div>
      </div>
      <ReportPreview neet className="relative" />
    </div>
  );
}

function Dots() {
  return <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_100%_0%,black,transparent_60%)]" />;
}

function ToolCell({ href, action, tone, title, body, art, plus = false }: Tool & { tone: "yellow" | "blue" | "green"; title: string; body: string; art: React.ReactNode; plus?: boolean }) {
  return (
    <li className={cn("tool-cell md:not-first:border-l md:not-first:border-line", `tone-${tone}`)}>
      <Link href={href} className="group flex h-full flex-col p-6 transition-colors hover:bg-tone/6 sm:px-8 md:px-6 lg:px-8">
        <span aria-hidden className="flex h-20 items-end">
          {art}
        </span>
        <span className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-game text-2xl leading-none">
          {title} {plus && <PlusBadge />}
        </span>
        <span className="mt-1 text-sm leading-relaxed text-fg-soft">{body}</span>
        <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-tone-text">
          {action} <Icon name="chevronRight" className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </Link>
    </li>
  );
}

/** The papers as sheets: 01 is lit because it is free, the others carry a lock. Past four, the last sheet counts the rest. */
function PapersArt({ count, unlocked }: { count: number; unlocked: boolean }) {
  const total = count || 3;
  const shown = total > 4 ? 3 : total;
  return (
    <span className="flex gap-2.5">
      {Array.from({ length: shown }, (_, i) => {
        const open = unlocked || i === 0;
        return (
          <span key={i} className={cn("pixel-corners flex h-20 w-15 flex-col justify-between p-2", open ? "bg-tone text-black" : "bg-tone/18 text-tone-text")}>
            <span className="font-pixel text-xs">{String(i + 1).padStart(2, "0")}</span>
            {open ? !unlocked && <span className="font-pixel text-[9px] uppercase">Free</span> : <PixelIcon name="lock" className="size-4" />}
          </span>
        );
      })}
      {total > shown && <span className={cn("pixel-corners grid h-20 w-12 place-items-center font-pixel text-sm", unlocked ? "bg-tone text-black" : "bg-tone/18 text-tone-text")}>+{total - shown}</span>}
    </span>
  );
}

const STACK = 5;

/** One real question type, year by year: more lit squares, more times asked. */
function YearsArt({ h }: { h: AcceleratedHighlights }) {
  if (!h.repeated) return null;
  const most = Math.max(...h.repeated.perYear, 1);
  return (
    <span className="flex w-full max-w-80 gap-1.5">
      {h.repeated.perYear.map((n, i) => {
        const lit = n === 0 ? 0 : Math.max(1, Math.round((n / most) * STACK));
        return (
          <span key={h.years[i]} className="flex flex-1 flex-col gap-0.75">
            {Array.from({ length: STACK }, (_, r) => (
              <span key={r} className={cn("h-2", STACK - r <= lit ? "bg-tone" : "bg-tone/14")} />
            ))}
            <span className="mt-1 text-center text-xs leading-4 tabular-nums text-fg-soft">{String(h.years[i]).slice(2)}</span>
          </span>
        );
      })}
    </span>
  );
}

/** A day of the plan: one task ticked, two to go. */
function PlanArt() {
  return (
    <span className="flex w-full max-w-52 flex-col gap-2.5">
      {["w-full", "w-4/5", "w-3/5"].map((w, i) => (
        <span key={w} className="flex items-center gap-3">
          <span className={cn("pixel-corners grid size-5 shrink-0 place-items-center", i === 0 ? "bg-tone text-black" : "bg-tone/22")}>{i === 0 && <PixelIcon name="check" className="size-3" />}</span>
          <span className="flex-1">
            <span className={cn("block h-2", w, i === 0 ? "bg-tone/65" : "bg-tone/22")} />
          </span>
        </span>
      ))}
    </span>
  );
}
