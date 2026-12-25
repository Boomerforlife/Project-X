import { createHash } from 'node:crypto';

/** Names for the leaderboard. Pure, so what other students can see is easy to test. */

const MOODS = ['Quiet', 'Steady', 'Curious', 'Patient', 'Bright', 'Bold', 'Calm', 'Clever', 'Focused', 'Gentle', 'Keen', 'Lucky', 'Nimble', 'Noble', 'Sharp', 'Swift'] as const;
const CATS = ['Tabby', 'Calico', 'Siamese', 'Bengal', 'Persian', 'Manx', 'Bombay', 'Sphynx', 'Ragdoll', 'Tuxedo', 'Burmese', 'Lynx', 'Ocelot', 'Caracal', 'Serval', 'Panther'] as const;

/** The same student always gets the same alias; the hash cannot be turned back into their id. */
export function aliasFor(userId: string): string {
  const h = createHash('sha256').update(`leaderboard:${userId}`).digest();
  return `${MOODS[h[0]! % MOODS.length]} ${CATS[h[1]! % CATS.length]} ${100 + (h.readUInt16BE(2) % 900)}`;
}

/**
 * First name and last initial ("Aarav S."), or null when the display name is not usable as one. Only letters (any
 * script), marks, hyphens and apostrophes pass, so links, handles and phone numbers cannot be put on the board.
 */
export function shortName(displayName: string | null): string | null {
  const words = (displayName ?? '').normalize('NFKC').trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first || !/^\p{L}[\p{L}\p{M}'’-]{0,19}$/u.test(first)) return null;
  const last = words.length > 1 ? words[words.length - 1]! : '';
  const initial = /^\p{L}/u.exec(last)?.[0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

export function publicName(userId: string, displayName: string | null, visibility: 'ALIAS' | 'NAME' | 'HIDDEN', chosen: string | null = null): string {
  return (visibility === 'NAME' ? shortName(displayName) : null) ?? (chosen || aliasFor(userId));
}
