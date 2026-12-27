import Link from "next/link";
import { breadcrumbJsonLd, type Crumb } from "@/lib/seo";
import { JsonLd } from "./JsonLd";

/** Visible breadcrumbs + matching BreadcrumbList JSON-LD (kept in sync by construction). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-fg-muted">
        {/* Phones: one line that scrolls sideways (faded at the edge), so a deep page does not open with two rows of links. */}
        <ol className="flex items-center gap-x-2 gap-y-1 no-scrollbar max-sm:overflow-x-auto max-sm:whitespace-nowrap max-sm:pr-6 max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] sm:flex-wrap">
          {items.map((c, i) => {
            const last = i === items.length - 1;
            return (
              <li key={c.path} className="flex shrink-0 items-center gap-2 sm:shrink">
                {last ? (
                  <span aria-current="page" className="text-fg-soft">{c.name}</span>
                ) : (
                  <>
                    <Link href={c.path} className="inline-flex items-center underline-offset-4 hover:text-fg hover:underline max-sm:min-h-11">
                      {c.name}
                    </Link>
                    <span aria-hidden className="text-fg-subtle">/</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(items)} />
    </>
  );
}
