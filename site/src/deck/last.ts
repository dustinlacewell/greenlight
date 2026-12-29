/** Their newest word, among what stands in a list. Pure. */
import type { Entry } from '../../shared/types.ts';

/** `entries` newest first, words of one minute in the order written: the last of them is the newest. */
export function lastWord(entries: Entry[]): Entry | undefined {
  let best: Entry | undefined;
  for (const e of entries) if (e.again?.said && (!best || e.ts >= best.ts)) best = e;
  return best;
}

/** The end of a sentence is where they go on: a long one shows its end, from a whole word. */
export function tail(said: string, most: number): string {
  if (said.length <= most) return said;
  const end = said.slice(-most);
  return `… ${end.slice(end.indexOf(' ') + 1)}`;
}

/** "finished 22:07", or that it may not be whole. */
export const wordMark = (e: Entry): string => (e.again?.writing ? 'may not be finished' : e.note?.finished ? `finished ${e.note.finished}` : '');
