import { describe, expect, it } from "vitest";
import { isBlockedNetwork, isScraper, isScraperSignature, parseNetworks, shortNetwork, traceFields, visitorIp } from "./scraper-guard";

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
const from = (ip: string) => new Headers({ "x-forwarded-for": `${ip}, 66.249.0.1` });

describe("blocked networks", () => {
  const list = parseNetworks("203.0.113.0/24, 2001:db8:5::/48");
  it("blocks only addresses inside the listed ranges", () => {
    expect(isBlockedNetwork(from("203.0.113.9"), list)).toBe(true);
    expect(isBlockedNetwork(from("203.0.114.9"), list)).toBe(false);
    expect(isBlockedNetwork(from("2001:db8:5::1"), list)).toBe(true);
    expect(isBlockedNetwork(from("2001:db8:6::1"), list)).toBe(false);
  });
  it("blocks nobody when nothing is configured or no address is known", () => {
    expect(parseNetworks(undefined)).toBeNull();
    expect(parseNetworks("")).toBeNull();
    expect(isBlockedNetwork(from("203.0.113.9"))).toBe(false);
    expect(isBlockedNetwork(new Headers(), list)).toBe(false);
    expect(isBlockedNetwork(new Headers({ "x-forwarded-for": "nonsense" }), list)).toBe(false);
  });
  it("ignores typos and ranges wide enough to hit ordinary visitors", () => {
    for (const bad of ["0.0.0.0/0", "10.0.0.0/8", "::/0", "203.0.113.0", "203.0.113.0/33", "abc/24", "1.2.3/24", ","]) expect(parseNetworks(bad)).toBeNull();
  });
});

describe("scraper signature", () => {
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36";
  const h = (ua: string, lang?: string) => new Headers({ "user-agent": ua, ...(lang === undefined ? {} : { "accept-language": lang }) });
  it("matches desktop Chrome sending en,en", () => {
    for (const ua of [CHROME, MAC]) {
      expect(isScraperSignature(h(ua, "en,en"))).toBe(true);
      expect(isScraper(h(ua, "en,en"))).toBe(true);
    }
  });
  it("never matches what real browsers send", () => {
    for (const lang of ["en-US,en;q=0.9", "en-GB,en-US;q=0.9,en;q=0.8", "en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7", "hi-IN,hi;q=0.9,en-US;q=0.8,en;q=0.7", "en", "en-US", "en;q=0.9", ""]) {
      expect(isScraper(h(CHROME, lang))).toBe(false);
    }
    expect(isScraper(h(CHROME))).toBe(false);
  });
  it("leaves every other client alone, whatever its language header", () => {
    for (const ua of [
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:150.0) Gecko/20100101 Firefox/150.0",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mediapartners-Google",
    ]) expect(isScraper(h(ua, "en,en"))).toBe(false);
  });
});

describe("trace", () => {
  it("never keeps a full address", () => {
    expect(shortNetwork("203.0.113.77")).toBe("203.0.113.0/24");
    expect(shortNetwork("2001:db8:5:7:1:2:3:4")).toBe("2001:db8:5::/48");
    expect(shortNetwork("2001:db8::1")).toBe("2001:db8:0::/48");
    expect(shortNetwork("x")).toBe("unknown");
    const h = from("203.0.113.77");
    h.set("user-agent", CHROME);
    const line = JSON.stringify(traceFields("/jee/questions/a-b/", h));
    expect(line).toContain("203.0.113.0/24");
    expect(line).not.toContain("203.0.113.77");
  });
  it("looks only at question pages opened by desktop Chrome", () => {
    const h = new Headers({ "user-agent": CHROME });
    expect(traceFields("/jee/questions/a-b/", h)).not.toBeNull();
    expect(traceFields("/dashboard/", h)).toBeNull();
    expect(traceFields("/jee/questions/a-b/", new Headers({ "user-agent": CHROME.replace("Safari", "Mobile Safari") }))).toBeNull();
  });
  it("prefers the address Fastly reports", () => {
    expect(visitorIp(new Headers({ "fastly-client-ip": "198.51.100.4", "x-forwarded-for": "203.0.113.9" }))).toBe("198.51.100.4");
  });
});
