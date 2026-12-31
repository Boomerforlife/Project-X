"use client";

import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PixelFire } from "@/components/updates/PixelFire";
import { cn } from "@/lib/cn";
import { promo, usePromo, useRegisterInlineSlot } from "@/lib/promo/client";
import type { PromptKind } from "@/lib/promo/signin";
import "./signin.css";

const COPY: Record<PromptKind, { title: string; body: string | null; cta: string }> = {
  card: { title: "Keep that answer?", body: "A free account saves your answers, bookmarks and streak.", cta: "Create free account" },
  banner: { title: "Your progress deserves to be saved.", body: "One free account for your practice, bookmarks and progress.", cta: "Sign in free" },
  reminder: { title: "Still practising? Keep it on a free account.", body: null, cta: "Save progress" },
};

/** A non-modal ask: it never takes focus or covers the page, and both ways out are always there. */
export function SigninPrompt({ kind, className }: { kind: PromptKind; className?: string }) {
  const id = useId();
  const c = COPY[kind];
  return (
    <aside aria-labelledby={id} className={cn("signin-prompt", `signin-prompt--${kind}`, className)}>
      <PixelFire className="signin-prompt__fire" colour="blaze" rows={18} cell={4} reach={0.7} sparks={5} />
      <span aria-hidden className="signin-prompt__disk">
        <Disk />
      </span>
      <div className="min-w-0 flex-1">
        <p id={id} className="pr-9 font-display font-semibold leading-snug">
          {c.title}
        </p>
        {c.body && <p className="mt-1 text-sm text-fg-muted">{c.body}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button size="sm" pixel className="max-sm:min-h-11" onClick={() => promo()?.open()}>
            {c.cta}
          </Button>
          <button type="button" className="signin-prompt__quiet" onClick={() => promo()?.optOut()}>
            Don&rsquo;t show again this session
          </button>
        </div>
      </div>
      <button type="button" className="signin__x" aria-label="Close, remind me later" onClick={() => promo()?.dismiss()}>
        <Icon name="x" className="size-4" />
      </button>
    </aside>
  );
}

/** A memory-card mark: "save your game". */
function Disk() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="size-full">
      <path fill="currentColor" d="M2 1h10l2 2v12H2z" />
      <path fill="var(--surface)" d="M4 2h7v4H4zM4 9h8v5H4z" />
      <path fill="currentColor" d="M8 3h2v2H8zM5 10h6v1H5zM5 12h4v1H5z" />
    </svg>
  );
}

/**
 * The prompt's place inside a page's own flow (under an answered question), so it covers nothing. While a page has one,
 * the floating copy stays away.
 */
export function SigninSlot() {
  useRegisterInlineSlot();
  const { prompt } = usePromo();
  if (!prompt) return null;
  return <SigninPrompt kind={prompt.kind} className="mt-4" />;
}
