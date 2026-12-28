/** The thread's own side of helper.ts. */
import { parentPort } from 'node:worker_threads';
import type { FromHelper, ToHelper } from './helper.ts';

export const say = (what: unknown, gives: ArrayBuffer[] = []): void => parentPort!.postMessage({ say: what } satisfies FromHelper, gives);

export function helping(answer: (ask: any) => unknown, told: (what: any) => void): void {
  parentPort!.on('message', async (m: ToHelper) => {
    if ('tell' in m) return told(m.tell);
    try {
      const value = await answer(m.ask);
      parentPort!.postMessage({ id: m.id, value } satisfies FromHelper);
    } catch (e) {
      console.error(e);
      parentPort!.postMessage({ id: m.id, error: (e as Error).message } satisfies FromHelper);
    }
  });
}
