"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { excluded, isBot, onPage, sectionOf } from "@/lib/visits";

/** Counts page views and visits for the admin overview (anonymous daily counters; see `@/lib/visits`). Renders nothing. */
export function VisitCounter() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || excluded(pathname)) return;
    if (isBot(navigator.userAgent, navigator.webdriver === true)) return;
    const section = sectionOf(pathname);
    const { visit, newVisitor } = onPage(
      { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) },
      Date.now(),
    );
    track("page_view", { context: section });
    if (visit) track("visit", { context: section });
    if (newVisitor) track("new_visitor");
  }, [pathname]);
  return null;
}
