"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useDemo } from "@/lib/demo/store";

/**
 * A link whose target depends on the visitor: the server (and crawlers, and the first client render) get the
 * signed-out target; a signed-in student gets theirs once the session is known. Same rule as SignedOutOnly.
 */
export function AuthLink({
  signedIn,
  signedOut,
  className,
}: {
  signedIn: { href: string; label: ReactNode };
  signedOut: { href: string; label: ReactNode };
  className?: string;
}) {
  const s = useDemo();
  const t = s?.user ? signedIn : signedOut;
  return (
    <Link href={t.href} className={className}>
      {t.label}
    </Link>
  );
}
