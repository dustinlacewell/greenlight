/** The line of small pictures: runs what order.ts names. The same picture is made once, however many wait for it. */
import { nextOf, stays, type Wish } from './order.ts';
import { rank } from './rank.ts';

/** What a job knows of itself while it runs: the program at work for it is hurried when somebody begins to wait. */
export interface Run { waited: boolean; pid?: number }
export type Job = (run: Run) => Promise<boolean>;
export interface Beforehand { key: string; ahead: number; job: Job }
interface Item extends Wish { job: Job; run: Run; done: Promise<boolean>; settle: (good: boolean) => void }

export function line() {
  const row = new Map<string, Item>();
  const running = new Map<string, Item>();
  /** made beforehand in vain: not tried again until somebody asks */
  const failed = new Set<string>();
  let last = 0;

  function item(key: string, job: Job): Item {
    let settle!: Item['settle'];
    const done = new Promise<boolean>((r) => { settle = r; });
    const it: Item = { key, job, people: 0, asked: 0, run: { waited: false }, done, settle };
    row.set(key, it);
    return it;
  }
  function go(): void {
    for (let it = nextOf([...row.values()], [...running.values()]); it; it = nextOf([...row.values()], [...running.values()])) {
      row.delete(it.key);
      running.set(it.key, it);
      it.run.waited = it.people > 0;
      void work(it);
    }
  }
  async function work(it: Item): Promise<void> {
    const good = await it.job(it.run).catch(() => false);
    if (!good) failed.add(it.key);
    running.delete(it.key);
    it.settle(good);
    go();
  }
  return {
    /** `gone`: the one who asks has gone away. */
    ask(key: string, job: Job, gone?: AbortSignal): Promise<boolean> {
      if (gone?.aborted) return Promise.resolve(false);
      const it = running.get(key) ?? row.get(key) ?? item(key, job);
      it.people++;
      it.asked = ++last;
      if (running.has(key) && !it.run.waited) {
        it.run.waited = true;
        rank(it.run.pid, true);
      }
      go();
      return new Promise((done) => {
        void it.done.then(done);
        gone?.addEventListener('abort', () => {
          it.people--;
          if (!stays(it)) row.delete(key);
          done(false);
          go();
        }, { once: true });
      });
    },
    /** All that is to be made while nobody waits: what an earlier list held and this one does not is dropped. */
    beforehand(list: readonly Beforehand[]): void {
      for (const it of row.values()) {
        it.ahead = undefined;
        if (!stays(it)) row.delete(it.key);
      }
      for (const { key, ahead, job } of list) {
        if (failed.has(key) || running.has(key)) continue;
        (row.get(key) ?? item(key, job)).ahead = ahead;
      }
      go();
    },
  };
}
