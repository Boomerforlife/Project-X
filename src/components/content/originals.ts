import type { PublicContentBlock } from "@/contracts";

/**
 * Questions transcribed from scanned papers keep their original cut-outs in the same content, as image blocks captioned
 * "Original question" (stem) or "Original option A" (an option). They are not shown inline: the text is the question,
 * and the originals sit behind a "View original" toggle so a student can check a formula against the paper.
 */
const ORIGINAL = /^Original (question|option [A-E])$/;

export type ImageBlock = Extract<PublicContentBlock, { type: "image" }>;

export function isOriginal(b: PublicContentBlock): b is ImageBlock {
  return b.type === "image" && typeof b.caption === "string" && ORIGINAL.test(b.caption);
}

/** Blocks to show inline. Falls back to every block if nothing but originals is left (never render an empty question). */
export function visibleBlocks(blocks: readonly PublicContentBlock[]): PublicContentBlock[] {
  const shown = blocks.filter((b) => !isOriginal(b));
  return shown.length > 0 ? shown : [...blocks];
}

export type OriginalPart = { label: string | null; image: ImageBlock };

/** The original cut-outs of a question in reading order: stem first, then each option labelled. Empty if none. */
export function originalParts(stem: readonly PublicContentBlock[] | undefined, options: readonly { id: string; blocks?: readonly PublicContentBlock[] }[]): OriginalPart[] {
  if (!stem || !stem.some(isOriginal)) return [];
  const parts: OriginalPart[] = stem.filter(isOriginal).map((image) => ({ label: null, image }));
  for (const o of options) for (const image of (o.blocks ?? []).filter(isOriginal)) parts.push({ label: o.id, image });
  return parts;
}
