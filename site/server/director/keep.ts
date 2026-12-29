/** What the site keeps of the talk on this disk: the talk itself, in the production's record; and beside the cache, which session it is and who runs it. */
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Said } from '../../shared/director.ts';
import { DIR } from '../../shared/folders.ts';
import { locked, writeWhole } from '../write/atomic.ts';
import { lineOf, readTalk } from './talk.ts';

export const talkFile = (): string => `${DIR.record}/director.jsonl`;
/** In the folder the sweep leaves alone (src/greenlight/production.py, own_cache). */
const own = (root: string, name: string) => join(root, DIR.cache, 'greenlight', 'director', name);

function json<T>(path: string): T | undefined {
  try { return JSON.parse(readFileSync(path, 'utf8')) as T; } catch { return undefined; }
}

export interface Talk { read(): Said[]; add(said: Said): void }
export function talkIn(root: string): Talk {
  const path = join(root, talkFile());
  const text = () => { try { return readFileSync(path, 'utf8'); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return ''; throw e; } };
  /** After half a line, left by a computer that lost its power, a new line begins. */
  const half = (): boolean => {
    let file: number;
    try { file = openSync(path, 'r'); } catch { return false; }
    try {
      const { size } = fstatSync(file);
      const last = Buffer.alloc(1);
      return size > 0 && readSync(file, last, 0, 1, size - 1) === 1 && last[0] !== 10;
    } finally { closeSync(file); }
  };
  return {
    read: () => readTalk(text()),
    add(said) {
      mkdirSync(dirname(path), { recursive: true });
      appendFileSync(path, `${half() ? '\n' : ''}${lineOf(said)}`);
    },
  };
}

/** `busy`: it had work in hand when this was written. `makers`: who was at work. */
export interface Kept { session?: string; busy?: boolean; makers?: string[] }
export interface Keeper { read(): Kept; write(kept: Kept): void }
export function keptIn(root: string): Keeper {
  const path = own(root, 'session.json');
  return { read: () => json<Kept>(path) ?? {}, write: (kept) => writeWhole(path, `${JSON.stringify(kept)}\n`) };
}

export interface Holder { pid: number; key: string; at: number; where: string }
const BEAT = 15_000;
const SILENT = 90_000;
function lives(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}
/** Somebody else runs the director now. Pure but for `alive`. */
export const heldBy = (holder: Holder | undefined, key: string, now: number, alive: (pid: number) => boolean): Holder | undefined =>
  holder && holder.key !== key && now - holder.at < SILENT && alive(holder.pid) ? holder : undefined;

export interface Place {
  /** Who runs the director elsewhere, if somebody does. */
  other(): Holder | undefined;
  /** Takes it, or says who has it. `lost`: somebody took it over, while this computer slept perhaps. */
  take(lost: () => void): Holder | undefined;
  leave(): void;
}
/** One production, one director. `where`: the address of this site. */
export function placeIn(root: string, where: string, key: string, alive = lives): Place {
  const path = own(root, 'here.json');
  let beat: ReturnType<typeof setInterval> | undefined;
  const other = () => heldBy(json<Holder>(path), key, Date.now(), alive);
  const write = () => writeWhole(path, `${JSON.stringify({ pid: process.pid, key, at: Date.now(), where } satisfies Holder)}\n`);
  const claim = () => locked(path, () => { const held = other(); if (!held) write(); return held; });
  const rest = () => { clearInterval(beat); beat = undefined; };
  return {
    other,
    take(lost) {
      const held = claim();
      if (!held && !beat) {
        beat = setInterval(() => {
          let gone: Holder | undefined;
          try { gone = claim(); } catch { return; }
          if (gone) { rest(); lost(); }
        }, BEAT);
        beat.unref();
      }
      return held;
    },
    leave() {
      if (!beat) return;
      rest();
      try { locked(path, () => { if (json<Holder>(path)?.key === key) rmSync(path, { force: true }); }); } catch { /* it grows old by itself */ }
    },
  };
}
