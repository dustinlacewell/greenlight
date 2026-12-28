/** Whole or not at all, and one at a time: the two promises every program that writes these pages keeps (docs/formats/page-heads.md). */
import { closeSync, mkdirSync, openSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** The whole file is written under another name, then renamed: a reader never sees half of it. */
export function writeWhole(path: string, data: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  const half = `${path}.${process.pid}.half`;
  writeFileSync(half, data);
  for (let tries = 0; ; tries++) {
    try {
      renameSync(half, path);
      return;
    } catch (e) {
      // Windows refuses while somebody holds the old file open: wait and try again.
      if (tries >= 20) { rmSync(half, { force: true }); throw e; }
      pause(50);
    }
  }
}

/** A lock as old as this belongs to a program that is gone. */
const DEAD = 60_000;
const PATIENCE = 5_000;

function take(lock: string): boolean {
  try { closeSync(openSync(lock, 'wx')); return true; } catch (e) {
    if (!['EEXIST', 'EPERM', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e;
  }
  const held = statSync(lock, { throwIfNoEntry: false });
  if (held && Date.now() - held.mtimeMs > DEAD) rmSync(lock, { force: true });
  return false;
}

/** `job` reads the page and writes it anew while nobody else does. */
export function locked<T>(path: string, job: () => T): T {
  const lock = `${path}.lock`;
  mkdirSync(dirname(path), { recursive: true });
  for (const end = Date.now() + PATIENCE; !take(lock); pause(50)) {
    if (Date.now() > end) throw new Error(`${lock} is held by somebody else`);
  }
  try { return job(); } finally { rmSync(lock, { force: true }); }
}
