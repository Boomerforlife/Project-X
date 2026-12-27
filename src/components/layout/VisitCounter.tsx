"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { channelOf, rememberChannel } from "@/lib/channel";
import { excluded, isBot, onPage, sectionOf } from "@/lib/visits";

/** Counts page views and visits for the admin overview (anonymous daily counters; see `@/lib/visits`). Renders nothing. */
export function VisitCounter() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || excluded(pathname)) return;
    // Do Not Track or Global Privacy Control: keep nothing in the browser and send nothing.
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl === true) return;
    if (isBot(navigator.userAgent, navigator.webdriver === true)) return;
    const section = sectionOf(pathname);
    const { visit, newVisitor } = onPage(
      { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) },
      Date.now(),
    );
    track("page_view", { context: section });
    if (visit) {
      track("visit", { context: section });
      // Where this visit came from (search engine, AI assistant, social, ...): only the code is counted.
      const channel = channelOf({ referrer: document.referrer, search: window.location.search, host: window.location.hostname });
      rememberChannel(localStorage, channel);
      track("visit_source", { context: channel });
    }
    if (newVisitor) track("new_visitor");
  }, [pathname]);
  return null;
}
