/**
 * Scrapers that pose as an ordinary browser (2027-01-02), so src/lib/blocked-crawlers.ts cannot name them.
 *
 * On 30 Dec to 1 Jan one of them made most of the website's requests, around the clock, rotating six desktop Chrome
 * User-Agents. Students use the same User-Agents, so it can only be told apart by where it connects from. Two switches,
 * both read from the server's environment and both off by default:
 *
 * - `BLOCKED_NETWORKS`: comma-separated CIDR ranges that get a 403 from src/proxy.ts. Hosting-company ranges only, never
 *   a home or mobile provider's.
 * - `SCRAPER_TRACE=on`: temporary. Logs question-page requests of desktop Chrome with a shortened network address
 *   (/24 for IPv4, /48 for IPv6: not enough to identify a person), to find those ranges. Turn it off afterwards.
 *
 * Do not refuse visitors by Accept-Language. Firebase Hosting rewrites it before the server sees it: an ordinary
 * `en-US,en;q=0.9` arrives as `en,en`. A rule built on that (live for two minutes on 2 Jan, no visitor hit) refuses
 * English-language desktop Chrome. Test any new rule through https://tabbyprep.in, not only on a tagged Cloud Run URL,
 * which skips Firebase.
 */
import { BlockList, isIP } from "node:net";

/** Parses CIDR ranges; anything malformed is skipped, so a typo can never block everyone. */
export function parseNetworks(value: string | undefined): BlockList | null {
  const list = new BlockList();
  let n = 0;
  for (const raw of (value ?? "").split(",")) {
    const m = /^([0-9a-fA-F.:]+)\/(\d{1,3})$/.exec(raw.trim());
    const family = m ? isIP(m[1]!) : 0;
    if (!m || family === 0) continue;
    const bits = Number(m[2]);
    // A very wide range is a mistake, not one scraper.
    if (bits < (family === 4 ? 12 : 24) || bits > (family === 4 ? 32 : 128)) continue;
    list.addSubnet(m[1]!, bits, family === 4 ? "ipv4" : "ipv6");
    n++;
  }
  return n > 0 ? list : null;
}

/** The visitor's address as Firebase Hosting reports it. */
export function visitorIp(headers: Headers): string | null {
  const ip = (headers.get("fastly-client-ip") ?? headers.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  return isIP(ip) ? ip : null;
}

const blocked = parseNetworks(process.env.BLOCKED_NETWORKS);

export function isBlockedNetwork(headers: Headers, list: BlockList | null = blocked): boolean {
  if (!list) return false;
  const ip = visitorIp(headers);
  return ip !== null && list.check(ip, isIP(ip) === 4 ? "ipv4" : "ipv6");
}

/** `203.0.113.7` → `203.0.113.0/24`; IPv6 keeps its first three groups. */
export function shortNetwork(ip: string): string {
  if (isIP(ip) === 4) return `${ip.split(".").slice(0, 3).join(".")}.0/24`;
  if (isIP(ip) !== 6) return "unknown";
  const [head = "", tail] = ip.split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const full = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${full.slice(0, 3).join(":")}::/48`;
}

const DESKTOP_CHROME = /\((?:Windows NT 10\.0; Win64; x64|Macintosh; Intel Mac OS X 10_15_7)\) AppleWebKit\/537\.36 \(KHTML, like Gecko\) Chrome\/(\d+)\.0\.0\.0 Safari\/537\.36$/;
const QUESTION_PAGE = /^\/(?:jee|neet|cuet)\/questions\/[^/]+\/$/;

/** One log line's fields, or null when the request is not the pattern being looked for. */
export function traceFields(pathname: string, headers: Headers): Record<string, string | number | boolean> | null {
  const chrome = DESKTOP_CHROME.exec(headers.get("user-agent") ?? "")?.[1];
  if (!chrome || !QUESTION_PAGE.test(pathname)) return null;
  const hops = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    message: "scraper-trace",
    chrome: Number(chrome),
    visitor: shortNetwork(visitorIp(headers) ?? ""),
    hops: hops.map(shortNetwork).join(" "),
    fastly: headers.has("fastly-client-ip"),
    dest: headers.get("sec-fetch-dest") ?? "",
    hints: headers.has("sec-ch-ua"),
    lang: (headers.get("accept-language") ?? "").slice(0, 20),
  };
}

export const TRACING = process.env.SCRAPER_TRACE === "on";
