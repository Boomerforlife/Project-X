import { describe, expect, it } from "vitest";
import type { PublicContentBlock } from "@/contracts";
import { isOriginal, originalParts, visibleBlocks } from "./originals";

const img = (caption?: string): PublicContentBlock => ({
  type: "image",
  asset_id: "00000000-0000-4000-8000-000000000001",
  alt: "scan",
  url: "https://example.test/a.png",
  width: 10,
  height: 10,
  ...(caption !== undefined ? { caption } : {}),
});
const p = (text: string): PublicContentBlock => ({ type: "paragraph", text });

describe("original scan cut-outs", () => {
  it("recognises only the exact original captions", () => {
    expect(isOriginal(img("Original question"))).toBe(true);
    expect(isOriginal(img("Original option C"))).toBe(true);
    expect(isOriginal(img("Figure 1"))).toBe(false);
    expect(isOriginal(img())).toBe(false);
    expect(isOriginal(p("Original question"))).toBe(false);
  });

  it("hides originals inline but keeps ordinary figures", () => {
    const figure = img("Figure 1");
    expect(visibleBlocks([p("Let $x=1$."), figure, img("Original question")])).toEqual([p("Let $x=1$."), figure]);
  });

  it("never renders an empty question", () => {
    const only = [img("Original question")];
    expect(visibleBlocks(only)).toEqual(only);
  });

  it("lists the stem, then each option labelled, and nothing for untranscribed questions", () => {
    const stem = [p("Q"), img("Original question")];
    const options = [
      { id: "A", blocks: [p("$1$"), img("Original option A")] },
      { id: "B", blocks: [p("$2$")] },
    ];
    expect(originalParts(stem, options).map((x) => x.label)).toEqual([null, "A"]);
    expect(originalParts([img()], options)).toEqual([]);
    expect(originalParts(undefined, options)).toEqual([]);
  });
});
