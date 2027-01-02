/**
 * The board of promotions on the current page: which campaigns are up (no two spaces show the same one), how many cards
 * sit in the page itself, and whether another panel is already asking for Plus.
 */
import type { CampaignId } from "./house";

export const MAX_INLINE = 2;

const up = new Map<string, CampaignId>();
const inline = new Set<string>();
let holds = 0;
let studies = 0;
let results = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Tells listeners now, and again once when the returned function undoes the change. */
function undoable(undo: () => void): () => void {
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    undo();
    emit();
  };
}

export const pagePromo = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  /** A card inside the page asks for one of the places there. */
  claimInline(id: string): boolean {
    if (holds > 0 || (inline.size >= MAX_INLINE && !inline.has(id))) return false;
    inline.add(id);
    return true;
  },
  releaseInline(id: string) {
    inline.delete(id);
  },
  show(id: string, campaign: CampaignId) {
    up.set(id, campaign);
  },
  drop(id: string) {
    up.delete(id);
  },
  /** Campaigns other spaces are showing. */
  taken(except: string): Set<CampaignId> {
    return new Set([...up].filter(([id]) => id !== except).map(([, c]) => c));
  },
  /** True while a panel elsewhere on the page is asking for Plus: no card joins it in the page. */
  held: () => holds > 0,
  hold(): () => void {
    holds += 1;
    return undoable(() => (holds -= 1));
  },
  /** True while a Learn-mode practice session is on screen: the side and bottom promotions may sit beside it. */
  studying: () => studies > 0,
  study(): () => void {
    studies += 1;
    return undoable(() => (studies -= 1));
  },
  /** True while an answer's result lies where the bottom promotion would sit: it steps aside. */
  resultUnderDock: () => results > 0,
  resultAtDock(): () => void {
    results += 1;
    return undoable(() => (results -= 1));
  },
};
