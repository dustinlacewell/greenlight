/** Asks each source in its time, and the director to look into the inbox. It runs in the director's program, of which a production has one, however many sites it has. */
import { setTimeout as pause } from 'node:timers/promises';
import { readInUse } from '../../accounts/file.ts';
import type { Box } from './box.ts';
import { fiveTurn } from './five.ts';
import { HOUR, hourTurn } from './hour.ts';
import { greenlightWatch, pagesCame, watched, type Said, type Watch } from './pages.ts';
import { planTurn } from './plans.ts';
import { refusedWords, wakeSettings } from './settings.ts';
import { roomsTurn } from './rooms.ts';
import { standTurn } from './stand.ts';

const LOOK = 10_000;

/** `look`: hands over what is due. `note`: a line of the site in the talk. */
export interface Woken { look(): void; note(words: string): void }
export interface Keeping {
  root: string;
  box: Box;
  director: Woken;
  watch?: Watch;
  now?: () => number;
  /** in ms: how long an hour is; how often the sources are asked; how long after a look at the pages that failed */
  every?: number;
  look?: number;
  rest?: number;
}

/** The same trouble is told once, and never stops the rest. */
function troubles() {
  const last = new Map<string, string>();
  return async (what: string, job: () => unknown): Promise<boolean> => {
    try { await job(); last.delete(what); return true; } catch (e) {
      const why = (e as Error).message;
      if (why !== last.get(what)) console.error(`${what}:`, why);
      last.set(what, why);
      return false;
    }
  };
}

/** A settings file that is being written is refused for a moment: only what is refused twice is said, and once. */
function refusals(root: string, say: (words: string) => void): () => void {
  let seen: string | undefined;
  let said: string | undefined;
  return () => {
    const { refused } = wakeSettings(root);
    if (refused && refused === seen && refused !== said) {
      said = refused;
      console.error(refused);
      say(refusedWords(refused));
    }
    if (!refused) said = undefined;
    seen = refused;
  };
}

/** Returns what ends it. */
export function keepInbox({ root, box, director, watch = greenlightWatch, now = Date.now, every = HOUR, look = LOOK, rest = 20_000 }: Keeping): () => void {
  const end = new AbortController();
  const { signal } = end;
  const safely = troubles();
  const sources: [string, () => unknown][] = [
    ['the settings', refusals(root, director.note)],
    ['the hour', () => hourTurn(root, box, now(), every)],
    ['the five hours', async () => { if (!readInUse(root).outside) await fiveTurn(root, box, now()); }],
    ['the planned events', () => planTurn(root, box, now())],
    ['the sleepers', () => standTurn(root, box, now())],
    ['the rooms', () => roomsTurn(root, box, now())],
  ];
  let asking = false;
  const ask = async () => {
    if (asking) return;
    asking = true;
    for (const [what, job] of sources) if (!signal.aborted) await safely(what, job);
    asking = false;
    if (!signal.aborted) director.look();
  };
  const timer = setInterval(() => void ask(), look);

  const hears = () => { try { return wakeSettings(root).hears; } catch { return false; } };
  const listed = (said: Said[]) => void safely('the pages', async () => {
    if (signal.aborted || !hears()) return;
    await box.change((inbox) => pagesCame(inbox, said, watched(root), now()));
    director.look();
  });
  const wait = () => pause(rest, undefined, { signal }).catch(() => { /* it ends */ });
  void (async () => {
    while (!signal.aborted) {
      const began = Date.now();
      const heard = hears() && await safely('the pages are not listened to', async () => {
        const code = await watch(root, signal, listed).catch((e: Error) => { if (signal.aborted) return 0; throw e; });
        if (code !== 0 && code !== 1 && !signal.aborted) throw new Error(`greenlight watch ended with ${code}`);
      });
      // One that comes back at once is not asked again at once.
      if (!heard || Date.now() - began < Math.min(rest, 1000)) await wait();
    }
  })();
  return () => { clearInterval(timer); end.abort(); };
}
