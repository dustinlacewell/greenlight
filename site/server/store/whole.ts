/** Whole or not at all (docs/formats/page-heads.md), and patience with a file that another program has in hand. */
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { threadId } from 'node:worker_threads';

const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

const IN_HAND = ['EPERM', 'EACCES', 'EBUSY'];
export const inHand = (e: unknown): boolean => IN_HAND.includes((e as NodeJS.ErrnoException).code ?? '');

/** Windows refuses to read, rename or delete a file at the moment somebody else has it in hand: wait a moment and try again. */
export function patiently<T>(act: () => T): T {
  for (let tries = 0; ; tries++) {
    try { return act(); } catch (e) {
      if (tries >= 20 || !inHand(e)) throw e;
      pause(50);
    }
  }
}

/** The whole file is written under another name, then renamed: a reader never sees half of it. */
export function writeWhole(path: string, data: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const half = `${path}.${process.pid}.${threadId}.half`;
  writeFileSync(half, data);
  try { patiently(() => renameSync(half, path)); } catch (e) {
    rmSync(half, { force: true });
    throw e;
  }
}
