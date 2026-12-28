"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/Primitives";

/**
 * A question/solution figure that opens full size on tap (scanned paper crops are small on phones). The image stays in
 * the server HTML with its alt text; the button only adds the zoom. In the dark theme `.q-img` dims white scans so they
 * stop glaring (globals.css). The phone hint sits in the caption line, never on the picture, where it could cover part
 * of the question.
 */
export function ZoomImage({ src, alt, width, height, caption }: { src: string; alt: string; width?: number; height?: number; caption?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block max-w-full cursor-zoom-in rounded-md text-left" aria-label={alt ? `Zoom image: ${alt}` : "Zoom image"}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote public asset URL; dimensions are supplied by the API when known */}
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className="q-img h-auto max-w-full rounded-md border border-line bg-white/5" />
      </button>
      <figcaption className={`mt-1 text-xs text-fg-muted ${caption ? "" : "sm:hidden"}`}>
        {caption}
        {/* The picture is the labelled control; this repeats it for touch, so it stays out of the tab order. */}
        <button type="button" aria-hidden tabIndex={-1} onClick={() => setOpen(true)} className="sm:hidden">
          {caption ? <span className="mx-1.5">·</span> : null}
          <span className="underline underline-offset-2">Tap to zoom</span>
        </button>
      </figcaption>
      <Dialog open={open} onClose={() => setOpen(false)} title="Image" wide className="max-w-[min(96vw,64rem)]!">
        <div className="max-h-[78vh] overflow-auto">
          {/* Never narrower than 40rem: on a phone the window scrolls sideways instead of shrinking the picture. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- same remote asset at full size */}
          <img src={src} alt={alt} className="q-img h-auto w-full min-w-160 rounded-md bg-white" />
        </div>
      </Dialog>
    </>
  );
}
