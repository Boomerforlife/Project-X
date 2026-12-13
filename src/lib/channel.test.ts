import { describe, expect, it } from "vitest";
import { CHANNELS, channelOf, type Channel } from "./channel";

const from = (referrer: string, search = "") => channelOf({ referrer, search, host: "tabbyprep.in" });

describe("channelOf", () => {
  it.each<[string, Channel]>([
    ["https://www.google.com/", "search_google"],
    ["https://www.google.co.in/search?q=jee+pyq", "search_google"],
    ["android-app://com.google.android.googlequicksearchbox/", "search_google"],
    ["https://www.bing.com/", "search_bing"],
    ["https://duckduckgo.com/", "search_other"],
    ["https://gemini.google.com/app", "ai_gemini"],
    ["https://www.perplexity.ai/search", "ai_perplexity"],
    ["https://chatgpt.com/", "ai_chatgpt"],
    ["https://copilot.microsoft.com/", "ai_copilot"],
    ["https://claude.ai/", "ai_claude"],
    ["https://m.youtube.com/", "social_youtube"],
    ["https://l.instagram.com/", "social_instagram"],
    ["https://old.reddit.com/r/x", "social_reddit"],
    ["https://t.co/abc", "social_other"],
    ["https://example.org/blog", "referral"],
    ["", "direct"],
    ["not a url", "direct"],
    ["https://tabbyprep.in/jee/", "direct"],
    ["https://accounts.google.com/", "direct"],
  ])("%s -> %s", (referrer, channel) => expect(from(referrer)).toBe(channel));

  it("trusts utm_source over a missing referrer", () => {
    expect(from("", "?utm_source=chatgpt.com")).toBe("ai_chatgpt");
    expect(from("", "?utm_source=perplexity")).toBe("ai_perplexity");
    expect(from("https://www.google.com/", "?utm_source=newsletter")).toBe("search_google");
  });

  it("is not fooled by look-alike hosts", () => {
    expect(from("https://notgoogle.example.com/")).toBe("referral");
    expect(from("https://google.evil.example/")).toBe("referral");
  });

  it("only produces codes the API accepts", () => {
    for (const c of CHANNELS) expect(c).toMatch(/^[a-z0-9_]{1,40}$/);
  });
});
