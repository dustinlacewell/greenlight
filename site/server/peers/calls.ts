/** The links to our peers: who is there, when each is asked again, and one question at a time to each. */
import { ask, within } from './talk.ts';
import { Away, SaidNo, type Link, type Transport } from './transport.ts';

const MINUTE = 60_000;
/** ms: a link has so long to come about */
const DIAL = 30_000;
/** how long we wait for the next look: while it is there, and after each time it was not */
const AGAIN = 5 * MINUTE;
/** ms: however often it calls, its shelf is not looked at more often */
const BREATH = 10_000;
const LATER = [1, 2, 4, 8, 15].map((minutes) => minutes * MINUTE);
/** of one other end: an older one is let go */
const MOST_LINKS = 2;

export type Trouble = 'away' | 'unknown' | 'bad';
interface One {
  links: Link[];
  here: boolean;
  due: number;
  fails: number;
  trouble?: Trouble;
  /** what was wrong with what it sent */
  words?: string;
  /** when it was last there, in this run of the program */
  last?: number;
  busy?: Promise<void>;
}

export function callsOf({ now, serve }: { now(): Date; /** answers what comes over a link, until it is closed */ serve(link: Link): void }) {
  const all = new Map<string, One>();
  const time = (): number => now().getTime();
  const one = (key: string): One => {
    let found = all.get(key);
    if (!found) all.set(key, found = { links: [], here: false, due: 0, fails: 0 });
    return found;
  };
  function gone(it: One, trouble: Trouble, words?: string): void {
    if (it.here) it.last = time();
    Object.assign(it, { here: false, trouble, words, due: time() + LATER[Math.min(it.fails, LATER.length - 1)], fails: it.fails + 1 });
  }
  function hold(link: Link): void {
    const it = one(link.key);
    it.links.push(link);
    for (const old of it.links.slice(0, -MOST_LINKS)) old.close();
    void link.closed.catch(() => {}).then(() => {
      it.links = it.links.filter((other) => other !== link);
      if (it.here && !it.links.length) gone(it, 'away');
    });
    serve(link);
  }
  async function dial(transport: Transport, key: string): Promise<Link> {
    let late = false;
    const dialled = transport.connect(key).then((link) => { if (late) link.close(); return link; }, () => { throw new Away('it cannot be reached'); });
    const link = await within(DIAL, dialled, () => { late = true; });
    hold(link);
    return link;
  }

  return {
    hold,
    /** Over the link there is, else over a new one: one that broke without a word is found out only by asking. */
    async ask(transport: Transport, key: string, question: object, most: number): Promise<Uint8Array> {
      const have = one(key).links.at(-1);
      if (have) {
        try { return await ask(have, question, most); } catch (e) {
          if (!(e instanceof Away)) throw e;
          have.close();
        }
      }
      return ask(await dial(transport, key), question, most);
    },
    /** One look at a time for each: who comes meanwhile waits for the same. */
    look(key: string, job: () => Promise<void>): Promise<void> {
      const it = one(key);
      return it.busy ??= job().then(
        () => { Object.assign(it, { here: true, last: time(), due: time() + AGAIN, fails: 0, trouble: undefined, words: undefined }); },
        (e: Error) => { gone(it, e instanceof SaidNo ? 'unknown' : e instanceof Away ? 'away' : 'bad', e.message); throw e; },
      ).finally(() => { it.busy = undefined; });
    },
    /** It has just spoken to us: if we thought it away, it is asked at once. */
    spoke(key: string): void { const it = one(key); if (!it.here) it.due = 0; },
    /** What it shares has changed: it is looked at now, not at the next round. */
    news(key: string): void { const it = one(key); it.due = Math.min(it.due, (it.last ?? 0) + BREATH); },
    soon: (key: string): void => { Object.assign(one(key), { due: 0, fails: 0 }); },
    isDue: (key: string): boolean => { const it = one(key); return !it.busy && it.due <= time(); },
    of: (key: string): Readonly<Pick<One, 'here' | 'trouble' | 'words' | 'last'>> | undefined => all.get(key),
    /** Whoever is not in `known` any more is let go. */
    only(known: ReadonlySet<string>): void {
      for (const [key, it] of all) if (!known.has(key)) { all.delete(key); for (const link of it.links) link.close(); }
    },
    /** Every link is over; whoever was there is asked again at once. */
    anew(): void { for (const it of all.values()) { Object.assign(it, { here: false, due: 0, fails: 0 }); for (const link of [...it.links]) link.close(); } },
  };
}
export type Calls = ReturnType<typeof callsOf>;
