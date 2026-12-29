/** Whole or not at all, and one at a time: the two promises every program that writes these pages keeps (docs/formats/page-heads.md). */
import { closeSync, mkdirSync, openSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

const IN_HAND = ['EPERM', 'EACCES', 'EBUSY'];

/** Windows refuses to rename or delete a file at the moment somebody else has it in hand: wait and try again. */
function patiently(act: () => void): void {
  for (let tries = 0; ; tries++) {
    try { return act(); } catch (e) {
      if (tries >= 20 || !IN_HAND.includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
      pause(50);
    }
  }
}

/** The whole file is written under another name, then renamed: a reader never sees half of it. */
export function writeWhole(path: string, data: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const half = `${path}.${process.pid}.half`;
  writeFileSync(half, data);
  try { patiently(() => renameSync(half, path)); } catch (e) {
    rmSync(half, { force: true });
    throw e;
  }
}

/** A lock as old as this belongs to a program that is gone. */
const DEAD = 60_000;
const PATIENCE = 5_000;

function take(lock: string): boolean {
  try { closeSync(openSync(lock, 'wx')); return true; } catch (e) {
    if (!['EEXIST', ...IN_HAND].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
  }
  try {
    const held = statSync(lock, { throwIfNoEntry: false });
    if (held && Date.now() - held.mtimeMs > DEAD) rmSync(lock, { force: true });
  } catch { /* it is being taken away at this moment */ }
  return false;
}

/** `job` reads the page and writes it anew while nobody else does. */
export function locked<T>(path: string, job: () => T): T {
  const lock = `${path}.lock`;
  mkdirSync(dirname(path), { recursive: true });
  for (const end = Date.now() + PATIENCE; !take(lock); pause(50)) {
    if (Date.now() > end) throw new Error(`${lock} is held by somebody else`);
  }
  try { return job(); } finally {
    // What was written stays written: a lock that can't be taken away now is dead in a minute.
    try { patiently(() => rmSync(lock, { force: true })); } catch { /* the next one waits */ }
  }
}
