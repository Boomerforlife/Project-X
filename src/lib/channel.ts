/**
 * Which kind of place a visit came from, as a short fixed code. It answers "do search engines and AI assistants send
 * students, and do they sign up and practise?" using the same anonymous daily counters as every other event
 * (`@/lib/analytics`): only the code is ever sent, never the referring address, the search words or anything about the
 * person. The codes must stay inside the API's dimension rule (lower-case letters, digits and "_").
 */

export const CHANNELS = [
  "search_google",
  "search_bing",
  "search_other",
  "ai_chatgpt",
  "ai_perplexity",
  "ai_gemini",
  "ai_copilot",
  "ai_claude",
  "social_youtube",
  "social_instagram",
  "social_reddit",
  "social_other",
  "referral",
  "direct",
] as const;
export type Channel = (typeof CHANNELS)[number];

/** Host of the referring page (or of a `utm_source` value) mapped to a channel. AI first: gemini.google.com is not a search. */
const RULES: [RegExp, Channel][] = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "ai_chatgpt"],
  [/(^|\.)perplexity(\.ai|\.com)?$/, "ai_perplexity"],
  [/^(gemini|bard)\.google\.com$/, "ai_gemini"],
  [/(^|\.)copilot(\.microsoft)?\.com$/, "ai_copilot"],
  [/(^|\.)claude\.(ai|com)$/, "ai_claude"],
  [/(^|\.)google\.[a-z.]{2,6}$|^com\.google\.android\.googlequicksearchbox$/, "search_google"],
  [/(^|\.)bing\.com$/, "search_bing"],
  [/(^|\.)(duckduckgo\.com|search\.yahoo\.com|yandex\.[a-z]{2,3}|ecosia\.org|search\.brave\.com)$/, "search_other"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "social_youtube"],
  [/(^|\.)instagram\.com$/, "social_instagram"],
  [/(^|\.)reddit\.com$/, "social_reddit"],
  [/(^|\.)(t\.co|x\.com|twitter\.com|facebook\.com|discord\.com|t\.me|telegram\.org|linkedin\.com|quora\.com|whatsapp\.com)$/, "social_other"],
];

const match = (host: string): Channel | null => RULES.find(([re]) => re.test(host))?.[1] ?? null;

/**
 * `utm_source` wins (ChatGPT adds `utm_source=chatgpt.com` to the links it cites, and some apps send no referrer), then
 * the referrer. Our own pages and the sign-in round trip count as "direct": they are not where the student came from.
 */
export function channelOf({ referrer, search, host }: { referrer: string; search: string; host: string }): Channel {
  const utm = new URLSearchParams(search).get("utm_source")?.toLowerCase() ?? "";
  const tagged = utm ? match(utm.includes(".") ? utm : `${utm}.com`) : null;
  if (tagged) return tagged;
  let from = "";
  try {
    from = referrer ? new URL(referrer).hostname.toLowerCase() : "";
  } catch {
    return "direct";
  }
  if (!from || from === host || from === "accounts.google.com") return "direct";
  return match(from) ?? "referral";
}

const KEY = "tp-channel";

/** Remember this visit's channel so sign-ups and practice sessions later in the visit can be counted against it. */
export function rememberChannel(store: Pick<Storage, "setItem">, channel: Channel) {
  try {
    store.setItem(KEY, channel);
  } catch {
    /* storage blocked: the visit is still counted, later steps are just not attributed */
  }
}

/** The current visit's channel, or undefined when unknown (never guessed). */
export function visitChannel(): Channel | undefined {
  try {
    const v = localStorage.getItem(KEY);
    return (CHANNELS as readonly string[]).includes(v ?? "") ? (v as Channel) : undefined;
  } catch {
    return undefined;
  }
}
