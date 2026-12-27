import type { PaperSummary } from "@projectx/contracts";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { CUET_ROUTES } from "../meta";
import { AuthLink } from "./AuthLink";

/** "24 May 2026 · Shift 1" from the paper's sitting (2024 keys print no shift). */
export function paperSitting(p: Pick<PaperSummary, "exam_date" | "shift">): string {
  const parts: string[] = [];
  if (p.exam_date) {
    const d = new Date(`${p.exam_date}T00:00:00Z`);
    if (!Number.isNaN(d.getTime())) parts.push(d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));
  }
  if (p.shift) parts.push(`Shift ${p.shift}`);
  return parts.join(" · ");
}

/**
 * NTA past papers of one subject. "Start" opens the timed paper in the exam shell for signed-in students; visitors are
 * sent to sign up and come back to the same paper. Full-paper allowances are the API's to enforce when it starts.
 */
export function PaperCards({ papers, headingLevel = 3, className }: { papers: PaperSummary[]; headingLevel?: 3 | 4; className?: string }) {
  const H = headingLevel === 3 ? "h3" : "h4";
  return (
    <ul className={cn("grid gap-3", className)}>
      {papers.map((p) => {
        const sitting = paperSitting(p);
        return (
          <li key={p.slug} className="surface flex items-center justify-between gap-4 p-4 max-sm:gap-3 max-sm:py-3">
            <div className="min-w-0">
              <H className="text-base font-semibold leading-snug">{sitting || p.title}</H>
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono max-sm:mt-1 max-sm:gap-x-2 text-xs tabular-nums text-fg-muted">
                <span>{p.question_count} Qs</span>
                <span aria-hidden>·</span>
                <span>{p.duration_min} min</span>
                <span aria-hidden className="max-sm:hidden">·</span>
                <span className="max-sm:hidden">NTA final key</span>
              </p>
            </div>
            <AuthLink
              className={buttonClass({ size: "sm", variant: "secondary", className: "shrink-0 max-sm:min-h-11" })}
              signedIn={{ href: CUET_ROUTES.paper(p.slug), label: <>Attempt<span className="sr-only"> {p.title}</span></> }}
              signedOut={{ href: routes.signup(CUET_ROUTES.paper(p.slug)), label: <>Sign up<span className="max-sm:sr-only"> to attempt</span><span className="sr-only"> {p.title}</span></> }}
            />
          </li>
        );
      })}
    </ul>
  );
}
