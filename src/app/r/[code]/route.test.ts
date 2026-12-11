import { describe, expect, it } from "vitest";
import { GET } from "./route";

const call = (url: string, code: string, headers: Record<string, string> = {}) =>
  GET(new Request(url, { headers }), { params: Promise.resolve({ code }) });

describe("invite link /r/CODE/", () => {
  it("redirects with a relative Location, so the container's own address never leaks (Cloud Run)", async () => {
    const res = await call("https://0.0.0.0:8080/r/abc123/", "abc123");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/signup/?invited=1");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/tp_invite=ABC123/);
    expect(cookie).toMatch(/Max-Age=2592000/);
    expect(cookie).toMatch(/Secure/);
  });

  it("marks the cookie Secure when a proxy says the visitor used https", async () => {
    const res = await call("http://0.0.0.0:8080/r/ABC123/", "ABC123", { "x-forwarded-proto": "https" });
    expect(res.headers.get("set-cookie") ?? "").toMatch(/Secure/);
  });

  it("sends a malformed code to the landing page without a cookie", async () => {
    const res = await call("http://localhost:3000/r/%3Cx%3E/", "<x>");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/");
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
