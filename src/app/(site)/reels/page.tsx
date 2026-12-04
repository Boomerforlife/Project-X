import { cacheLife, cacheTag } from "next/cache";
import { EmptyState, PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { SubjectTag } from "@/components/ui/Badges";
import { Icon } from "@/components/ui/Icon";
import { REELS, publishedReels, reelLabel, reelQuestionHref, type Reel } from "@/content/reels";
import { pageMetadata } from "@/lib/seo";
import { SITE, SOCIAL_PROFILES } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name} reels: solve the question from the video`,
  description: "Every TabbyPrep reel ends on a real JEE Main previous-year question. Find the reel you watched and solve that exact question, free.",
  path: "/reels/",
  noindex: REELS.length === 0,
});

/**
 * Which reels are live. Scheduled reels stay hidden until their publish time; the list is recomputed every 15 minutes,
 * so a new reel shows up here within a quarter of an hour of going live. Nothing personal is involved.
 */
async function liveReels(): Promise<Reel[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  cacheTag("web", "reels");
  return publishedReels(new Date());
}

const SUBJECT_ID = { Physics: "physics", Chemistry: "chemistry", Mathematics: "mathematics" } as const;

export default async function ReelsPage() {
  const reels = await liveReels();
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Reels", path: "/reels/" },
        ]}
        eyebrow="Reels"
        title="Solve the question from the video"
        lede="Each TabbyPrep reel ends on a real JEE Main previous-year question. Find the one you watched and tap to solve it: free, no sign-up needed."
      />
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        {reels.length === 0 ? (
          <EmptyState title="The first reel is on its way" body="Check back soon. Meanwhile, practise JEE Main questions by chapter.">
            <ButtonLink href="/jee/" size="sm">
              Start practising
            </ButtonLink>
          </EmptyState>
        ) : (
          <ol className="space-y-4" aria-label="Reels, newest first">
            {reels.map((r) => (
              <li key={r.number}>
                <article aria-labelledby={`reel-${r.number}`} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
                  <h2 id={`reel-${r.number}`} className="text-lg font-semibold leading-snug">
                    <span className="font-pixel text-sm text-fg-muted">{reelLabel(r.number)}</span> <span aria-hidden>·</span> {r.title}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
                    <SubjectTag subject={SUBJECT_ID[r.subject]} label={r.subject} />
                    <span>{r.chapter}</span>
                    <span aria-hidden>·</span>
                    <span>JEE Main {r.year}</span>
                  </div>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <ButtonLink href={reelQuestionHref(r)} className="w-full justify-center sm:w-auto">
                      Solve this question
                    </ButtonLink>
                    <div className="flex items-center gap-4 text-sm">
                      <a href={r.youtubeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-fg-muted hover:text-fg">
                        <Icon name="youtube" className="size-4" />
                        Watch on YouTube<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      {r.instagramUrl && (
                        <a href={r.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-fg-muted hover:text-fg">
                          <Icon name="instagram" className="size-4" />
                          Watch on Instagram<span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-10 text-sm text-fg-muted">
          New reels most days. Follow {SITE.name} on{" "}
          {SOCIAL_PROFILES.filter((p) => p.id !== "discord").map((p, i, all) => (
            <span key={p.id}>
              {i > 0 && (i === all.length - 1 ? " and " : ", ")}
              <a className="underline underline-offset-2 hover:text-fg" href={p.url} target="_blank" rel="noopener noreferrer">
                {p.name}
              </a>
            </span>
          ))}
          .
        </p>
      </div>
    </>
  );
}
