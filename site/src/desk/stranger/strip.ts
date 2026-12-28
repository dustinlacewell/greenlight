/** Where things stand on the strip of a film that a stranger watched. Pure. */
import type { Feeling, Mood, Thought } from '../../../server/read/stranger.ts';

export interface Cell extends Thought { to: number }
export interface Stretch { from: number; to: number; mood: Mood; named: boolean }

/** A film's clock lands a little beside the second it was sent to. */
const NEAR = 0.05;

/** Each thought lasts until the next one, the last until the end. What was written past the end has no place. */
export const cellsOf = (thoughts: Thought[], seconds: number): Cell[] => {
  const all = thoughts.filter((t) => t.at < seconds);
  return all.map((t, i) => ({ ...t, to: all[i + 1]?.at ?? seconds })).filter((c) => c.to > c.at);
};

export const cellAt = (cells: Cell[], second: number): number => cells.findLastIndex((c) => c.at <= second + NEAR);

const LETTER = 6.6;
/** `named`: its word has room, and the same word does not stand just before it. */
export function stretches(feelings: Feeling[], seconds: number, width: number): Stretch[] {
  const each = width / seconds;
  const out: Stretch[] = [];
  feelings.forEach(({ at, mood }, i) => {
    const to = Math.min(feelings[i + 1]?.at ?? seconds, seconds);
    const last = out.at(-1);
    if (!mood || to <= at) return;
    if (last?.mood === mood && last.to === at) last.to = to;
    else out.push({ from: at, to, mood, named: false });
  });
  let free = 0;
  for (const s of out) {
    if (s.from * each < free) continue;
    s.named = true;
    free = s.from * each + s.mood.length * LETTER + 8;
  }
  return out;
}

const MOST = 10;
/** For a little more room nobody should have to push the strip along. */
const WORTH = 1.4;
/** So wide that the shortest thought still holds a word, but never without end. */
export const widthFor = (cells: Cell[], seconds: number, room: number, least: number): number => {
  const shortest = Math.min(...cells.map((c) => c.to - c.at));
  const wanted = (least / shortest) * seconds;
  return Math.round(wanted < room * WORTH ? room : Math.min(room * MOST, wanted));
};

export const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
