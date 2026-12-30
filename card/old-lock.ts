/**
 * An older lock that programs outside the line still take: a folder or a file that is there while somebody works (`queue.old_lock`).
 * While somebody else has it, we wait. While we have our turn, we put ours there. Ours is known by its number on the disk, and that
 * is written down BEFORE it is put in place: whatever dies in between, nobody ever takes away a lock of somebody else.
 */
import { linkSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { uptime } from 'node:os';
import { dirname } from 'node:path';

export class OldLock {
  readonly path: string;
  constructor(path: string) { this.path = path; }

  /** What lies there now. */
  number(): string | undefined { return numberOf(this.path); }

  /** True: ours lies there. A link to a file made ready beside it is one step, and is refused when anything is there already. */
  put(name: string, writeDown: (number: string) => void): boolean {
    if (this.number()) return false;
    const ready = this.#ready(name);
    mkdirSync(dirname(ready), { recursive: true });
    writeFileSync(ready, `${name}\n`);
    try {
      writeDown(numberOf(ready)!);
      linkSync(ready, this.path);
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false; // somebody was quicker
      throw e;
    } finally { rmSync(ready, { force: true }); }
  }

  /** Only ours, and what was made ready for it. */
  takeAway(name: string, number: string | undefined): void {
    rmSync(this.#ready(name), { force: true });
    if (number && this.number() === number) rmSync(this.path, { force: true });
  }

  /** Is it older than the last start of this computer? Then whoever made it is gone, though only a person may say so. */
  isFromBeforeTheStart(): boolean {
    try { return statSync(this.path).ctimeMs / 1000 < Date.now() / 1000 - uptime(); } catch { return false; }
  }

  #ready(name: string): string { return `${this.path}.${name}.ready`; }
}

function numberOf(path: string): string | undefined {
  try { return String(statSync(path, { bigint: true }).ino); } catch (e) {
    if (['ENOENT', 'ENOTDIR'].includes((e as NodeJS.ErrnoException).code ?? '')) return undefined;
    throw e;
  }
}
