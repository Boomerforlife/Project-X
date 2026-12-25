/** Longest leaderboard nickname, so a name fits its row. Any text is allowed (owner decision 2026-12-26). */
export const NICKNAME_MAX = 30;

/** Tidies spacing and length. Null when nothing is left: the generated nickname is used then. */
export function cleanNickname(input: string): string | null {
  const text = input.replace(/\p{Cc}/gu, ' ').trim().replace(/\s+/g, ' ');
  return [...text].slice(0, NICKNAME_MAX).join('').trim() || null;
}
