/** Our house as the peers may see it: the shelf, made anew when somebody asks and the last one is some minutes old. */
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Held } from '../../../core/peers/shelf.ts';
import type { Shelf } from '../../../core/formats/shelf.ts';
import { openProduction, type Places } from '../../../core/production.ts';

export interface Seen { shelf: Shelf; held: Held[] }
/** What would lie on the shelf if this were shared. */
export type Look = (share: readonly string[]) => Promise<Seen>;

export const lookInThread = (root: string, places: Places): Look => (share) => new Promise((done, fail) => {
  const thread = new Worker(join(import.meta.dirname, 'look-thread.ts'), { workerData: { root, share: [...share], ...places } });
  thread.once('message', done);
  thread.once('error', fail);
  thread.once('exit', () => fail(new Error('the look at our own shelf broke off'))); // too late to matter once it has answered
});

const FRESH = 120_000;
/** While somebody fetches file after file, an older one is good enough: each file is held against its mark. */
const STILL_GOOD = 900_000;

export function houseOfOurs({ root, places, look, now }: { root: string; places: Places; look: Look; now(): Date }) {
  let made: { share: string; at: number; seen: Seen } | undefined;
  let making: { share: string; seen: Promise<Seen> } | undefined;
  const share = (): string[] => openProduction(root, places).settings.share;

  function make(wanted: string[]): Promise<Seen> {
    const name = JSON.stringify(wanted);
    if (making?.share === name) return making.seen;
    const at = now().getTime();
    const mine = { share: name, seen: look(wanted) };
    making = mine;
    return mine.seen.then((seen) => { made = { share: name, at, seen }; return seen; }).finally(() => { if (making === mine) making = undefined; });
  }
  /** What is not shared any more is gone at once, however new the last look is. */
  async function ours(good = FRESH): Promise<Seen> {
    for (;;) {
      const wanted = share();
      if (!wanted.length) return { shelf: { files: [], changelog: [] }, held: [] };
      const age = made?.share === JSON.stringify(wanted) ? now().getTime() - made.at : Infinity;
      if (age > good || age < 0) await make(wanted);
      else if (age > FRESH) void make(wanted).catch(() => { /* asked for again */ });
      if (made && made.share === JSON.stringify(share())) return made.seen;
    }
  }
  return {
    look, share, ours: () => ours(), quickly: () => ours(STILL_GOOD),
    /** The last look, however old; nothing: it is being made. */
    last(): Seen | undefined {
      const wanted = share();
      if (made?.share === JSON.stringify(wanted)) return made.seen;
      if (!wanted.length) return { shelf: { files: [], changelog: [] }, held: [] };
      void make(wanted).catch(() => { /* asked for again */ });
      return undefined;
    },
  };
}
export type House = ReturnType<typeof houseOfOurs>;
