import Link from "next/link";
import { getExams, getSubjects } from "@/lib/data";
import { FooterAccountLink } from "./FooterAccountLink";
import { TRACK_INFO, examLabel } from "@/lib/exams";
import { liveTracks } from "@/lib/live-tracks";
import { SITE, SOCIAL_PROFILES } from "@/lib/site";
import { Icon } from "@/components/ui/Icon";
import { Wordmark } from "./Wordmark";

export async function SiteFooter() {
  // The footer must never take the whole site down: if the API is unreachable, fall back to
  // plain subject links (navigation only, no content) and let the page itself show its error state.
  const fallback = (t: "jee" | "neet") => TRACK_INFO[t].subjects.map((id) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1), summary: "" }));
  const [jee, jeeExams, live] = await Promise.all([
    getSubjects("jee").catch(() => fallback("jee")),
    getExams("jee").catch(() => TRACK_INFO.jee.exams),
    liveTracks(),
  ]);
  // NEET gets a column only once it has published questions (no links to empty or missing pages before that).
  const neet = live.includes("neet") ? await getSubjects("neet").catch(() => []) : [];
  const cols = [
    {
      title: "JEE",
      links: [
        // Name only the exams that have questions ("JEE Main" today), never an exam we do not cover yet.
        { href: "/jee/", label: examLabel("jee", jeeExams) },
        ...jee.map((s) => ({ href: `/jee/${s.id}/`, label: s.name })),
        { href: "/jee/pyq/", label: "JEE PYQs" },
        { href: "/jee/mock-tests/", label: "JEE Main mock tests" },
        { href: "/jee/chapter-weightage/", label: "Chapter weightage" },
      ],
    },
    ...(neet.length
      ? [
          {
            title: "NEET",
            links: [
              { href: "/neet/", label: "NEET UG" },
              ...neet.map((s) => ({ href: `/neet/${s.id}/`, label: s.name })),
              { href: "/neet/pyq/", label: "NEET PYQs" },
              { href: "/neet/mock-tests/", label: "NEET mock tests" },
            ],
          },
        ]
      : []),
    {
      title: "Study",
      links: [
        { href: "/questions/", label: "All practice" },
        { href: "/exams/", label: "Entrance exams" },
        { href: "/cuet/", label: "CUET UG" },
        { href: "/accelerated-learning/", label: "Accelerated Learning" },
        { href: "/study-plans/", label: "Study plan", sub: true },
        { href: "/resources/", label: "Resources" },
        { href: "/pricing/", label: "Pricing" },
      ],
    },
    {
      title: "Company",
      links: [
        { href: "/about/", label: "About" },
        { href: "/contact/", label: "Contact" },
        { href: "/terms/", label: "Terms" },
        { href: "/privacy/", label: "Privacy" },
        { href: "/refund-policy/", label: "Refunds" },
      ],
    },
  ];

  return (
    <footer data-chrome className="mt-24 border-t border-line">
      <div className={`mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-12 md:gap-10 sm:px-6 ${cols.length >= 4 ? "md:grid-cols-[1.4fr_repeat(4,1fr)]" : "md:grid-cols-[1.4fr_repeat(3,1fr)]"}`}>
        <div className="space-y-3 max-md:col-span-2">
          <Wordmark />
          <p className="max-w-xs text-sm text-fg-muted">{SITE.tagline}.</p>
          {SOCIAL_PROFILES.length > 0 && (
            <ul aria-label={`${SITE.name} on social media`} className="flex gap-2 pt-1">
              {SOCIAL_PROFILES.map((p) => (
                <li key={p.id}>
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label={`${SITE.name} on ${p.name} (${p.handle}), opens in a new tab`}
                    title={`${p.name} · ${p.handle}`}
                    className="inline-flex size-10 items-center justify-center rounded-lg border border-line text-fg-muted transition-colors hover:border-fg-muted hover:text-fg"
                  >
                    <Icon name={p.id} className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        {cols.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="mb-3 font-pixel text-[0.7rem] uppercase tracking-widest text-fg-subtle">{col.title}</h2>
            <ul className="space-y-2 text-sm max-md:space-y-0">
              {col.links.map((l) => (
                <li key={l.href} className={"sub" in l ? "pl-3" : undefined}>
                  <Link href={l.href} className="text-fg-muted hover:text-fg max-md:flex max-md:min-h-10 max-md:items-center">
                    {l.label}
                  </Link>
                </li>
              ))}
              {col.title === "Study" && (
                <li>
                  <FooterAccountLink />
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-fg-subtle sm:px-6">
          JEE Main, NEET UG and CUET UG are conducted by the National Testing Agency (NTA), and JEE Advanced by the IITs under the Joint Admission
          Board. {SITE.name} ({SITE.spacedName}) is an independent practice platform and is not affiliated with, or endorsed by, any of them. Previous-year
          question papers and official answer keys belong to their publishers and are credited on each question; see the{" "}
          <Link href="/terms/" className="underline-offset-2 hover:underline">
            terms
          </Link>{" "}
          for credits and how to request removal.
        </p>
      </div>
    </footer>
  );
}
