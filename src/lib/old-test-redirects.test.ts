import { describe, expect, it } from "vitest";
// @ts-expect-error Next ships its matcher without types
import { compile, pathToRegexp } from "next/dist/compiled/path-to-regexp";
import { oldTestRedirects } from "./old-test-redirects";

// The real matcher, so a pattern Next would refuse fails here and not in the build.
/** What next.config.ts would answer for a path, with the matcher Next uses. */
function go(path: string): string | null {
  for (const r of oldTestRedirects()) {
    const keys: { name: string }[] = [];
    const m = pathToRegexp(r.source, keys, { strict: true, sensitive: false, delimiter: "/" }).exec(path);
    if (m) return compile(r.destination, { validate: false })(Object.fromEntries(keys.map((k, i) => [k.name, m[i + 1] ?? ""])));
  }
  return null;
}

describe("old /tests/ addresses", () => {
  it("sends the list and each paper to PYQs", () => {
    expect(go("/tests/")).toBe("/jee/pyq/");
    expect(go("/tests/jee-main-2024-01-27-shift-1/")).toBe("/jee/pyq/2024/jee-main-2024-01-27-shift-1/");
    expect(go("/tests/neet-ug-2025-code-45/")).toBe("/neet/pyq/2025/neet-ug-2025-code-45/");
  });
  it("sends predicted papers to their own page", () => {
    expect(go("/tests/jee-main-2027-predicted-paper-01/")).toBe("/accelerated-learning/predicted-papers/jee-main-2027-predicted-paper-01/");
  });
  it("falls back to the hub, and leaves the limit page alone", () => {
    expect(go("/tests/unavailable/")).toBe("/jee/pyq/");
    expect(go("/tests/neet-mock/")).toBe("/neet/pyq/");
    expect(go("/tests/limit/")).toBeNull();
  });
});
