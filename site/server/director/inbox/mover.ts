/**
 * What the ways before the inbox told already, taken for done: `watch.json` and `five.json`. An older copy of the program
 * may still write them for a while. Pure, and the same twice.
 */
import { step, type Inbox } from './inbox.ts';
import type { Said } from './pages.ts';

/** `watch.json` as it lies there: the lines that were told, and when it was written. */
export interface Watched { lines: string[]; at: number }

/**
 * The first time the pages are listened to: where nothing says what was told, all that is there counts as told; and so
 * do the verdicts that name no file, which were not heard of before. Later only a `watch.json` written anew is taken in.
 */
export function movedPages(inbox: Inbox, said: Said[], watched: Watched | undefined, now: number): Inbox {
  const first = !inbox.pages;
  if (!first && (!watched || watched.at === inbox.pages!.watched)) return inbox;
  const lines = new Set(watched?.lines);
  const told = said.filter((s) => (first && (inbox.blind || !watched || s.unnamed)) || lines.has(s.words)).map((s) => s.id);
  const { blind: _, ...next } = step(inbox, { is: 'told', ids: told, now });
  return { ...next, pages: { since: inbox.pages?.since ?? now, ...(watched ? { watched: watched.at } : {}) } };
}

/** `resets`: of the five hours that the director was told of last. */
export const movedFive = (inbox: Inbox, resets: number | undefined, now: number): Inbox =>
  (resets === undefined ? inbox : step(inbox, { is: 'told', ids: [`five:${resets}`], now }));
