/** Where lines are ordered: what is kept is told at once, the rest is asked for behind, one call at a time. Everything outside is handed in. */
import { clockText } from '../../../core/formats/times.ts';
import type { Rest, ShortModel } from '../../shared/short.ts';
import { answerFor, callsOn, keyOf, question, SYSTEM, withLines, type Kept, type Text } from '../model/short.ts';

export const MOST_CALLS_A_DAY = 40;
export const BATCH = 12;
const MOST_WAITING = 200;
/** A moment, so that what a page asks for goes in one call. */
const GATHER = 400;
/** A call that failed is not made again for so long. */
const AGAIN = 10 * 60_000;

export type Chosen = Exclude<ShortModel, 'off'>;
export interface Parts {
  model(): ShortModel;
  /** why nothing may be asked now, the daily limit apart */
  rests(): Promise<Exclude<Rest, 'day'> | undefined>;
  ask(model: Chosen, system: string, words: string): Promise<string>;
  read(): Kept;
  write(kept: Kept): void;
  now?: () => number;
  later?: (run: () => void, ms: number) => void;
  most?: number;
}

export function deskOf({ model, rests, ask, read, write, now = Date.now, later = (run, ms) => { setTimeout(run, ms).unref(); }, most = MOST_CALLS_A_DAY }: Parts) {
  let kept: Kept | undefined;
  const have = (): Kept => (kept ??= read());
  const waiting = new Map<string, Text & { model: Chosen }>();
  const asked = new Set<string>();
  /** when a key that failed may be tried again */
  const failed = new Map<string, number>();
  let going = false;
  let resting: Rest | undefined;
  const today = () => clockText(new Date(now())).slice(0, 10);

  function hold(next: Kept): void {
    kept = next;
    try { write(next); } catch (e) { console.error('the short lines were not kept:', (e as Error).message); }
  }

  async function work(): Promise<void> {
    const chosen = model();
    const first = [...waiting.entries()].filter(([, t]) => t.model === chosen).slice(0, BATCH);
    resting = chosen === 'off' || !first.length ? undefined : callsOn(have(), today()) >= most ? 'day' : await rests().catch(() => 'pace' as const);
    // What may not be asked now is let go of; the page asks again when it is looked at.
    if (chosen === 'off' || !first.length || resting) { waiting.clear(); going = false; return; }
    for (const [key] of first) { waiting.delete(key); asked.add(key); }
    hold({ ...have(), day: today(), calls: callsOn(have(), today()) + 1 });
    const texts = first.map(([, t]) => t);
    try {
      const lines = answerFor(texts, await ask(chosen, SYSTEM, question(texts)));
      hold(withLines(have(), Object.fromEntries(first.map(([key], i) => [key, lines[i] ?? '']))));
    } catch (e) {
      console.error('no short lines:', (e as Error).message);
      for (const [key] of first) failed.set(key, now() + AGAIN);
    }
    for (const [key] of first) asked.delete(key);
    if (waiting.size) later(() => void work(), 0);
    else going = false;
  }

  return {
    /** Nothing where a line is not there: never waits. `wait`: ask again, more is on its way. */
    lines(texts: (Text | undefined)[]): { lines: (string | undefined)[]; wait: boolean } {
      const chosen = model();
      let wait = false;
      const lines = texts.map((t) => {
        if (!t || chosen === 'off') return undefined;
        const key = keyOf(chosen, t);
        const line = have().lines[key];
        if (line !== undefined) return line || undefined;
        if ((failed.get(key) ?? 0) > now()) return undefined;
        if (!asked.has(key) && !waiting.has(key)) {
          if (waiting.size >= MOST_WAITING || callsOn(have(), today()) >= most) return undefined;
          waiting.set(key, { ...t, model: chosen });
        }
        wait = true;
        return undefined;
      });
      if (waiting.size && !going) { going = true; later(() => void work(), GATHER); }
      return { lines, wait };
    },
    state(): { model: ShortModel; calls: number; most: number; rest?: Rest } {
      const calls = callsOn(have(), today());
      const rest = calls >= most ? 'day' as const : resting;
      return { model: model(), calls, most, ...(rest ? { rest } : {}) };
    },
  };
}
export type Desk = ReturnType<typeof deskOf>;
