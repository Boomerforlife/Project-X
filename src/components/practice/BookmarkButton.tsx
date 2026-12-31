"use client";

import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { toggleBookmark, useDemo } from "@/lib/demo/store";
import { promo } from "@/lib/promo/client";
import { useWhenLoaded } from "@/lib/useWhenLoaded";

/** "Bookmark" on a public question page. A visitor is asked to sign in, and the question is saved once they have. */
export function BookmarkButton({ questionId, className }: { questionId: string; className?: string }) {
  const s = useDemo();
  const saved = Boolean(s?.bookmarks[questionId]);
  const press = useWhenLoaded(s !== null, () => {
    if (s?.user) return void toggleBookmark(questionId);
    promo()?.requireAccount({ feature: "bookmark", returnTo: window.location.pathname, pending: { kind: "bookmark", questionId } });
  });
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => press()}
      className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg", saved && "text-fg", className)}
    >
      <Icon name="bookmark" className={cn("size-4", saved && "fill-current")} /> {saved ? "Bookmarked" : "Bookmark"}
    </button>
  );
}
