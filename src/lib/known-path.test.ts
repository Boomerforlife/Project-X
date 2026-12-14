import { describe, expect, it } from "vitest";
import { isPossiblePath } from "./known-path";

describe("isPossiblePath", () => {
  it("accepts every route shape", () => {
    for (const p of [
      "/",
      "/about/",
      "/opengraph-image/",
      "/practice/session/",
      "/admin/questions/",
      "/jee/",
      "/neet/",
      "/jee/physics/",
      "/jee/physics/electrostatics/",
      "/neet/biology/cell/",
      "/jee/chapter-weightage/",
      "/jee/mock-tests/",
      "/neet/mock-tests/",
      "/jee/pyq/",
      "/jee/pyq/2024/",
      "/jee/pyq/2024/jee-main-2024-04-08-shift-1/",
      "/jee/questions/some-slug-jee-main-2021/",
    ])
      expect(isPossiblePath(p), p).toBe(true);
  });

  it("rejects shapes no route serves", () => {
    for (const p of [
      "/random-top-level/",
      "/wp-admin/",
      "/jee/xyz-nope/",
      "/jee/biology/",
      "/neet/mathematics/",
      "/jee/physics/a/b/",
      "/jee/pyq/20x4/",
      "/jee/pyq/2024/a/b/",
      "/jee/questions/",
      "/jee/questions/a/b/",
      "/jee/chapter-weightage/x/",
      "/jee/mock-tests/x/",
      "/questions/some-cuet-question-slug/",
      "/exams/x/",
    ])
      expect(isPossiblePath(p), p).toBe(false);
  });
});

describe("STATIC_ROOTS", () => {
  it("lists every top-level route folder", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const app = join(process.cwd(), "src/app");
    const roots = readdirSync(app)
      .filter((g) => g.startsWith("(") && statSync(join(app, g)).isDirectory())
      .flatMap((g) => readdirSync(join(app, g)).filter((d) => statSync(join(app, g, d)).isDirectory() && !d.startsWith("[")));
    for (const r of roots) expect(isPossiblePath(`/${r}/`), r).toBe(true);
  });
});
