import Link from "next/link";
import type { CuetOverview, CuetSyllabusRef } from "@projectx/contracts";
import { loadCuetOverview } from "@/components/cuet/site/data";
import { NTA_SYLLABUS_PAGE, ProvisionalNote, SourceLink } from "@/components/cuet/site/ui";
import { CATEGORY, CATEGORY_ORDER, CUET_ROUTES } from "@/components/cuet/meta";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { pageMetadata, safeMetadata } from "@/lib/seo";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "CUET UG", path: CUET_ROUTES.landing },
  { name: "Syllabus", path: CUET_ROUTES.syllabus },
];

/** Distinct "official year -> target year" pairs among provisional syllabi (normally exactly one). */
function provisionalPairs(o: CuetOverview): Pick<CuetSyllabusRef, "official_year" | "target_year">[] {
  const seen = new Map<string, Pick<CuetSyllabusRef, "official_year" | "target_year">>();
  for (const s of o.subjects) {
    if (s.syllabus?.provisional) seen.set(`${s.syllabus.official_year}-${s.syllabus.target_year}`, s.syllabus);
  }
  return [...seen.values()];
}

const years = (o: CuetOverview) => [...new Set(o.subjects.flatMap((s) => (s.syllabus ? [s.syllabus.official_year] : [])))].sort();

export async function generateMetadata() {
  return safeMetadata(async () => {
    const o = await loadCuetOverview();
    const withUnits = o?.subjects.filter((s) => s.unit_count > 0).length ?? 0;
    if (!o || withUnits === 0) {
      return pageMetadata({ title: "CUET UG syllabus", description: "The CUET UG syllabus for every subject.", path: CUET_ROUTES.syllabus, noindex: true });
    }
    const by = (c: string) => o.subjects.filter((s) => s.category === c).length;
    const y = years(o);
    return pageMetadata({
      title: `CUET UG Syllabus: Unit-wise Outline for All ${o.subjects.length} Subjects`,
      description:
        `The CUET UG syllabus for every subject on one page: ${by("LANGUAGE")} languages, ${by("DOMAIN")} domain subjects and the General Aptitude Test, ` +
        `with NTA paper codes and unit counts${y.length ? `, from NTA's ${y.join("/")} syllabus` : ""}, each linked to its full unit and topic list.`,
      path: CUET_ROUTES.syllabus,
    });
  });
}

export default async function CuetSyllabusPage() {
  const o = await loadCuetOverview();
  if (!o || o.subjects.length === 0) {
    return (
      <>
        <PageHeader crumbs={CRUMBS} eyebrow="CUET UG" title="CUET UG syllabus" />
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <EmptyState title="The CUET UG syllabus is not available here yet" body={<>NTA publishes the syllabus for every subject on its <SourceLink href={NTA_SYLLABUS_PAGE}>CUET UG syllabus page</SourceLink>.</>}>
            <ButtonLink href="/" variant="secondary" size="sm">
              Back to home
            </ButtonLink>
          </EmptyState>
        </div>
      </>
    );
  }

  const pairs = provisionalPairs(o);
  const allProvisional = o.subjects.every((s) => s.syllabus?.provisional);
  const groups = CATEGORY_ORDER.map((c) => ({ c, list: o.subjects.filter((s) => s.category === c) })).filter((g) => g.list.length > 0);
  const totalUnits = o.subjects.reduce((n, s) => n + s.unit_count, 0);

  return (
    <>
      <PageHeader
        crumbs={CRUMBS}
        eyebrow="CUET UG · every subject"
        title="CUET UG syllabus, subject by subject"
        lede={`${o.subjects.length} subjects and ${totalUnits.toLocaleString("en-IN")} syllabus units, listed by NTA paper code. Open a subject for its units and topics.`}
      >
        <div className="mt-6 max-w-2xl space-y-3">
          {pairs.map((p) => (
            <ProvisionalNote key={`${p.official_year}-${p.target_year}`} syllabus={p} />
          ))}
          <p className="text-sm text-fg-muted">
            Source: National Testing Agency (NTA). Read the original documents on the <SourceLink href={NTA_SYLLABUS_PAGE}>official CUET UG syllabus page</SourceLink>.
          </p>
        </div>
        <nav aria-label="Groups" className="mt-6 flex flex-wrap gap-2">
          {groups.map(({ c, list }) => (
            <Link
              key={c}
              href={`#${c.toLowerCase()}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line px-3 text-sm text-fg-soft hover:border-line-strong hover:text-fg"
            >
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: CATEGORY[c].accent }} />
              {CATEGORY[c].plural}
              <span className="font-mono text-xs tabular-nums text-fg-subtle">{list.length}</span>
            </Link>
          ))}
        </nav>
      </PageHeader>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6">
        {groups.map(({ c, list }) => (
          <section key={c} id={c.toLowerCase()} aria-labelledby={`${c}-h`} className="scroll-mt-20" style={{ "--cuet-accent": CATEGORY[c].accent } as React.CSSProperties}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2 id={`${c}-h`} className="text-3xl font-semibold text-[var(--cuet-accent)]">
                {CATEGORY[c].plural}
              </h2>
              <p className="text-sm text-fg-muted">{CATEGORY[c].blurb}</p>
            </div>
            <table className="mt-2 w-full border-collapse text-left text-sm">
              <caption className="sr-only">{CATEGORY[c].plural}: NTA code, subject, units, topics and syllabus version</caption>
              <thead>
                <tr className="border-b border-line text-xs text-fg-subtle">
                  <th scope="col" className="w-16 py-2 pr-3 font-medium">
                    Code
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Subject
                  </th>
                  <th scope="col" className="w-16 py-2 pr-3 text-right font-medium">
                    Units
                  </th>
                  <th scope="col" className="hidden w-16 py-2 pr-3 text-right font-medium sm:table-cell">
                    Topics
                  </th>
                  <th scope="col" className="hidden w-48 py-2 font-medium md:table-cell">
                    Syllabus
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.segment} className="border-b border-line hover:bg-surface">
                    <td className="py-3 pr-3 align-top font-mono font-semibold tabular-nums">{s.official_code ?? <span className="text-fg-subtle">—</span>}</td>
                    <th scope="row" className="py-3 pr-3 align-top font-normal">
                      <Link href={CUET_ROUTES.subject(s.segment)} className="inline-flex min-h-6 items-center font-medium max-sm:min-h-11 text-fg-soft underline-offset-4 hover:text-fg hover:underline">
                        {s.name}
                      </Link>
                    </th>
                    <td className="py-3 pr-3 text-right align-top font-mono tabular-nums text-fg-soft">{s.unit_count || <span className="text-fg-subtle">–</span>}</td>
                    <td className="hidden py-3 pr-3 text-right align-top font-mono tabular-nums text-fg-muted sm:table-cell">{s.topic_count || <span className="text-fg-subtle">–</span>}</td>
                    <td className="hidden py-3 align-top text-xs text-fg-muted md:table-cell">
                      {s.syllabus ? (
                        <>
                          <span className="font-mono">{s.syllabus.label}</span>
                          {s.syllabus.provisional && !allProvisional && <span className="ml-1.5 text-review">provisional</span>}
                          {!s.syllabus.verified && <span className="ml-1.5 text-fg-subtle">unchecked</span>}
                        </>
                      ) : (
                        <span className="text-fg-subtle">not added yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </>
  );
}
