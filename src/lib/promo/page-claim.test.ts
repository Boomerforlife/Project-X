import { describe, expect, it } from "vitest";
import { MAX_INLINE, pagePromo } from "./page-claim";

describe("the page's promotion board", () => {
  it("lets only so many cards into the page", () => {
    const ids = Array.from({ length: MAX_INLINE }, (_, i) => `card-${i}`);
    for (const id of ids) expect(pagePromo.claimInline(id)).toBe(true);
    expect(pagePromo.claimInline("one-more")).toBe(false);
    ids.forEach((id) => pagePromo.releaseInline(id));
    expect(pagePromo.claimInline("one-more")).toBe(true);
    pagePromo.releaseInline("one-more");
  });

  it("tells a space what the others show", () => {
    pagePromo.show("left", "save");
    pagePromo.show("right", "ad_free");
    expect([...pagePromo.taken("right")]).toEqual(["save"]);
    pagePromo.drop("left");
    pagePromo.drop("right");
    expect(pagePromo.taken("dock").size).toBe(0);
  });

  it("keeps cards out while another panel asks for Plus", () => {
    const release = pagePromo.hold();
    expect(pagePromo.claimInline("card")).toBe(false);
    release();
    release(); // twice is once
    expect(pagePromo.held()).toBe(false);
  });
});
