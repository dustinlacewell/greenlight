/** What the site keeps of the talk on this disk: the talk itself, in the production's record; and beside the cache, which session it is and which program runs it. */
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Said } from '../../shared/director.ts';
import { DIR } from '../../shared/folders.ts';
import { writeWhole } from '../write/atomic.ts';
import { lineOf, readTalk, unanswered } from './talk.ts';

export const talkFile = (): string => `${DIR.record}/director.jsonl`;
/** In the folder the sweep leaves alone (src/greenlight/production.py, own_cache). */
export const ownFile = (root: string, name: string): string => join(root, DIR.cache, 'greenlight', 'director', name);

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
  const path = ownFile(root, 'session.json');
  return { read: () => json<Kept>(path) ?? {}, write: (kept) => writeWhole(path, `${JSON.stringify(kept)}\n`) };
}

/** Work was cut off, or words lie there without an answer in a talk that was going on: the director goes on by itself. Pure. */
export const cutOff = ({ session, busy, makers }: Kept, talk: Said[]): boolean =>
  !!busy || !!makers?.length || (!!session && unanswered(talk).length > 0);

/** The program in which the director runs now, for whoever wants to clear its folder away. */
/** `plans`: it hands the planned events out. */
export interface Host { pid: number; folder: string; since: string; plans?: boolean }
export const hostFile = (root: string): string => ownFile(root, 'host.json');
export const hostLog = (root: string): string => ownFile(root, 'host.log');
