/**
 * /llms.txt (llmstxt.org): a short plain-text guide to the site for AI assistants and crawlers. It says the same
 * things the public pages say (no separate content for bots), with counts read from the API, and points to the pages
 * worth reading. Not a ranking signal for Google Search; it helps assistants describe the site correctly.
 */
import { GUIDES } from "@/content/guides";
import { brandFacts, fmt } from "@/lib/brand-facts";
import { loadCuetOverview } from "@/components/cuet/site/data";
import { FULL_PAPERS } from "@/lib/data";
import { SITE, absoluteUrl } from "@/lib/site";

export async function GET() {
  const [facts, cuet] = await Promise.all([brandFacts().catch(() => []), loadCuetOverview().catch(() => null)]);
  const lines: string[] = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `${SITE.name} (also written ${SITE.alternateNames.join(", ")}) is an independent entrance exam preparation website (JEE Main, NEET (UG), CUET UG) at ${absoluteUrl("/")}. ` +
      "Most questions are previous-year questions from the official papers published by the National Testing Agency (NTA), with answers matched to NTA's final answer key; " +
      "a smaller set are labelled practice questions written for the site. " +
      `${SITE.name} is not affiliated with NTA or any exam body.`,
    "",
  ];
  for (const f of facts) {
    const subjects = f.subjects.filter((s) => s.questions > 0);
    lines.push(`## ${f.name} content`, "");
    lines.push(`- ${fmt(f.questions)} published questions across ${f.chapters.length} chapters (${subjects.map((s) => `${s.name}: ${fmt(s.questions)}`).join(", ")})`);
    for (const p of f.papers) {
      lines.push(`- ${p.exam} previous-year papers: ${p.count}${p.span ? ` (${p.span})` : ""}`);
    }
    lines.push("");
    for (const s of subjects) lines.push(`- [${f.name} ${s.name} chapters](${absoluteUrl(`/${f.track}/${s.id}/`)})`);
    lines.push(`- [${f.name} previous-year papers](${absoluteUrl(`/${f.track}/pyq/`)})`, "");
  }
  // CUET UG: listed only when the API serves it; no question counts (it states what the pages show, nothing more).
  if (cuet && cuet.subjects.length) {
    lines.push(
      "## CUET UG",
      "",
      "CUET UG (Common University Entrance Test, undergraduate) is conducted by NTA. " +
        `${SITE.name}'s CUET UG section lists every subject with its NTA paper code, a unit-wise syllabus taken from NTA's syllabus documents, and the NTA test pattern.`,
      "",
      `- [CUET UG subjects, NTA paper codes and test pattern](${absoluteUrl("/cuet/")})`,
      `- [CUET UG syllabus for every subject](${absoluteUrl("/cuet/syllabus/")})`,
      "",
    );
  }
  lines.push(
    "## Key pages",
    "",
    `- [About ${SITE.name}](${absoluteUrl("/about/")}): what the site is and where its questions come from`,
    `- [JEE practice by subject and chapter](${absoluteUrl("/jee/")})`,
    ...(FULL_PAPERS
      ? [
          `- [Full JEE Main previous-year papers in an exam-style CBT](${absoluteUrl("/jee/pyq/")})`,
          `- [JEE Main mock tests from previous-year papers](${absoluteUrl("/jee/mock-tests/")}): free account needed; monthly limit on the free plan`,
        ]
      : []),
    `- [JEE Main chapter-wise weightage](${absoluteUrl("/jee/chapter-weightage/")}): previous-year question counts per chapter and year`,
    `- [Free and Plus plans](${absoluteUrl("/pricing/")})`,
    `- [Contact](${absoluteUrl("/contact/")})`,
    "",
    ...(GUIDES.length
      ? ["## Guides", "", ...GUIDES.map((g) => `- [${g.title}](${absoluteUrl(`/resources/${g.slug}/`)}): ${g.description}`), ""]
      : []),
    "## Optional",
    "",
    `- [Sitemap of every public page](${absoluteUrl("/sitemap.xml")})`,
    "",
  );
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
