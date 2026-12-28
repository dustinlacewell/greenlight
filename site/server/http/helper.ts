/**
 * A second thread that is asked and answers, so that long reading never keeps the server from its visitors. When it ends
 * unasked it is begun again, and what it still owes is asked once more.
 */
import { Worker } from 'node:worker_threads';

/** To the thread: a question that wants an answer, or something it is only told. */
export type ToHelper = { id: number; ask: unknown } | { tell: unknown };
/** From the thread: an answer, or something it says of itself. */
export type FromHelper = { id: number; value?: unknown; error?: string } | { say: unknown };

interface Owed { ask: unknown; tries: number; done: (value: any) => void; fail: (e: Error) => void }
interface Hooks {
  hear?: (said: any) => void;
  /** what each new thread is told before it is asked anything */
  first?: () => unknown[];
  /** begun again at once, not only when it is asked next */
  always?: () => boolean;
}

const TRIES = 2;
const REST = 500;

export function helper(file: string, workerData: unknown, { hear, first, always }: Hooks = {}) {
  const owed = new Map<number, Owed>();
  let thread: Worker | undefined;
  let resting: ReturnType<typeof setTimeout> | undefined;
  let last = 0;

  function begin(): Worker {
    const mine = new Worker(file, { workerData });
    thread = mine;
    mine.unref();
    mine.on('message', (m: FromHelper) => {
      if ('say' in m) return hear?.(m.say);
      const one = owed.get(m.id);
      owed.delete(m.id);
      if (m.error === undefined) one?.done(m.value); else one?.fail(new Error(m.error));
    });
    mine.on('error', (e) => console.error(`${file} broke:`, e));
    mine.on('exit', () => { if (thread === mine) ended(); });
    for (const tell of first?.() ?? []) mine.postMessage({ tell } satisfies ToHelper);
    for (const [id, one] of owed) send(mine, id, one);
    return mine;
  }
  function send(to: Worker, id: number, one: Owed): void {
    one.tries++;
    to.postMessage({ id, ask: one.ask } satisfies ToHelper);
  }
  function ended(): void {
    thread = undefined;
    for (const [id, one] of owed) {
      if (one.tries < TRIES) continue;
      owed.delete(id);
      one.fail(new Error('the reading broke off twice'));
    }
    resting = setTimeout(() => { resting = undefined; if (owed.size || always?.()) begin(); }, REST);
  }
  return {
    ask<T>(ask: unknown): Promise<T> {
      return new Promise((done, fail) => {
        const [id, one] = [++last, { ask, tries: 0, done, fail }];
        // A new thread is asked all that is owed.
        if (thread) send(thread, id, one);
        owed.set(id, one);
        if (!thread && !resting) begin();
      });
    },
    /** One that has not begun is told by `first` when it does. */
    tell(tell: unknown): void { thread?.postMessage({ tell } satisfies ToHelper); },
    /** Whether a new one begins, which `first` tells all it has to know. */
    begin(): boolean {
      if (thread) return false;
      if (!resting) begin();
      return true;
    },
    stop(): void {
      const mine = thread;
      thread = undefined;
      clearTimeout(resting);
      resting = undefined;
      void mine?.terminate();
    },
  };
}
export type Helper = ReturnType<typeof helper>;
