"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArtCard } from "@/components/promo/ArtCard";
import { ButtonLink } from "@/components/ui/Button";
import { useAuthView } from "@/components/layout/NavLinks";
import { routes } from "@/lib/routes";
import { dismiss, isDismissed } from "@/lib/promo/dismissal";
import { isSignupCardPath } from "@/lib/promo/visitor-paths";

const KEY = "tabby.visitorCard.dismissedAt";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DELAY_MS = 12_000;

/**
 * A quiet, dismissible invitation for signed-out visitors to register. Fixed in the corner, never modal, never blocking
 * the page. Renders nothing on the server (usePathname makes it dynamic, hence the Suspense boundary).
 */
export function VisitorSignupCard() {
  return (
    <Suspense fallback={null}>
      <Card />
    </Suspense>
  );
}

function Card() {
  const pathname = usePathname() ?? "/";
  const { view } = useAuthView();
  const [due, setDue] = useState(false);
  const [closed, setClosed] = useState(false);

  // Mount-only timer. The dismissal check runs inside the callback, so storage is never read during render.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!isDismissed(KEY, TTL_MS)) setDue(true);
    }, DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  if (!due || closed || view !== "signedOut" || !isSignupCardPath(pathname)) return null;

  const back = pathname === "/" ? null : pathname;
  const onDismiss = () => {
    dismiss(KEY);
    setClosed(true);
  };

  return (
    <div className="rise pointer-events-none fixed inset-x-3 bottom-3 z-30 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[22rem]">
      <ArtCard
        floating
        accent="physics"
        eyebrow="Studying without an account?"
        title="Register free. Keep every bit of progress."
        onDismiss={onDismiss}
        dismissLabel="Close this card"
      >
        <ul className="mt-3 hidden space-y-1.5 text-sm text-fg-muted sm:block">
          <li>Your answers and progress, saved</li>
          <li>A mistake notebook that fills itself</li>
          <li>Bookmarks and a review list</li>
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ButtonLink href={routes.signup(back)} size="sm" pixel>
            Create free account
          </ButtonLink>
          <ButtonLink href={routes.login(back)} size="sm" variant="ghost">
            Log in
          </ButtonLink>
        </div>
      </ArtCard>
    </div>
  );
}
