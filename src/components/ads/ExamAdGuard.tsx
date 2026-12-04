"use client";
import { useEffect } from "react";

/**
 * The CBT must never run with third-party ad code on the page. The site is an SPA, so a client-side navigation from an
 * ad page into /cbt/ would carry the AdSense and Funding Choices scripts along (SiteAdScript only pauses them). If any
 * is present when the exam shell mounts, reload once: the fresh page load starts on a blocked path, where no ad script
 * is ever loaded. The attempt lives on the server (its id is in the URL), so nothing the student did is lost, and the
 * reload happens before the first question is shown. A loaded page has no ad script, so this cannot loop.
 */
export function ExamAdGuard() {
  useEffect(() => {
    const adCode = document.querySelector(
      'script[src*="pagead2.googlesyndication.com"], script[src*="fundingchoicesmessages.google.com"], ins.adsbygoogle, iframe[id^="aswift_"]',
    );
    if (adCode) window.location.reload();
  }, []);
  return null;
}
