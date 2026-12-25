import { LEADERBOARD_PAGE_SIZE, levelForXp, type Leaderboard, type LeaderboardPeriod } from "@projectx/contracts";
import { dayKey, startOfWeek } from "./dates";
import { xpState } from "./progress";
import type { DemoState } from "./types";

/** Made-up peers for the browser-only demo. API mode reads GET /leaderboard. */
const PEERS = [
  "Quiet Tabby 412", "Ananya R.", "Brave Falcon 208", "Vihaan K.", "Ishita M.", "Lucky Comet 731", "Kabir S.", "Diya P.", "Calm Otter 155", "Arjun N.",
  "Meera J.", "Swift Lynx 904", "Reyansh T.", "Saanvi G.", "Bright Ember 367", "Aditya B.", "Myra D.", "Rohan V.", "Clever Panda 520", "Tara L.",
  "Krish A.", "Zoya H.", "Steady River 246", "Neel C.", "Gentle Maple 618", "Riya W.", "Bold Kite 873", "Dev O.", "Silent Pixel 339", "Isha F.",
];

export function demoLeaderboard(s: DemoState, period: LeaderboardPeriod, page: number): Leaderboard {
  const mine = xpState(s);
  const xp = period === "week" ? mine.week : mine.total;
  const visibility = s.user?.leaderboardVisibility ?? "ALIAS";
  const name = visibility === "NAME" ? (s.user?.name ?? "You") : (s.user?.nickname ?? "Clever Tabby 101");
  const peers = PEERS.map((n, i) => {
    const total = Math.max(120, 9800 - i * 330);
    // Two of them tie, so the shared rank is visible in the demo.
    return { name: n, xp: period === "week" ? Math.max(20, 940 - (i === 4 ? 3 : i) * 31) : total, level: levelForXp(total).level, is_you: false };
  });
  const listed = visibility !== "HIDDEN" && xp > 0;
  const all = [...peers, ...(listed ? [{ name, xp, level: levelForXp(mine.total).level, is_you: true }] : [])].sort((a, b) => b.xp - a.xp);
  const rows = all.map((r) => ({ ...r, rank: all.findIndex((x) => x.xp === r.xp) + 1 }));
  const above = all.filter((r) => r.xp > xp);
  const from = (page - 1) * LEADERBOARD_PAGE_SIZE;
  return {
    period,
    week_start: dayKey(startOfWeek()),
    page,
    has_more: rows.length > from + LEADERBOARD_PAGE_SIZE,
    total_ranked: rows.length,
    rows: rows.slice(from, from + LEADERBOARD_PAGE_SIZE),
    me: { rank: listed ? above.length + 1 : null, xp, level: levelForXp(mine.total).level, name, visibility, xp_to_next: listed && above.length ? above[above.length - 1]!.xp - xp + 1 : null },
  };
}
