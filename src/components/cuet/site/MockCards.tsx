import type { CuetMockSummary } from "@projectx/contracts";
import { PlusBadge } from "@/components/billing/PlusBadge";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { routes } from "@/lib/routes";
import { CUET_ROUTES } from "../meta";
import { AuthLink } from "./AuthLink";
import { marking } from "./ui";

/**
 * Published CUET mock tests. "Start" opens the exam shell for signed-in students; visitors are sent to sign up and come
 * back to the same mock. A Plus mock says so up front; the API decides access when it starts (403 without the pass).
 */
export function MockCards({ mocks, headingLevel = 3, className }: { mocks: CuetMockSummary[]; headingLevel?: 3 | 4; className?: string }) {
  const H = headingLevel === 3 ? "h3" : "h4";
  return (
    <ul className={cn("grid gap-3", className)}>
      {mocks.map((m) => {
        const plus = m.access_tier === "PREMIUM";
        return (
          <li key={m.slug} className={cn("surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between", plus && "plus-tint")}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <H className="text-base font-semibold leading-snug">{m.title}</H>
                {plus && <PlusBadge label="Plus" />}
              </div>
              {m.description && <p className="mt-1 text-sm leading-relaxed text-fg-muted">{m.description}</p>}
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-fg-muted">
                <span>{m.question_count} Qs</span>
                <span aria-hidden>·</span>
                <span>{m.duration_min} min</span>
                <span aria-hidden>·</span>
                <span>{marking(m.marks_correct, m.marks_wrong)}</span>
                <span aria-hidden>·</span>
                <span>max {m.max_score}</span>
              </p>
              {plus && <p className="mt-1 text-xs text-fg-subtle">Needs a Tabby Plus pass.</p>}
            </div>
            <AuthLink
              className={buttonClass({ size: "sm", variant: plus ? "secondary" : "primary", className: "shrink-0" })}
              signedIn={{ href: CUET_ROUTES.mock(m.slug), label: <>Start<span className="sr-only"> {m.title}</span></> }}
              signedOut={{ href: routes.signup(CUET_ROUTES.mock(m.slug)), label: <>Sign up to start<span className="sr-only"> {m.title}</span></> }}
            />
          </li>
        );
      })}
    </ul>
  );
}
