/**
 * `PAGE.lock`: who makes the file holds it and writes a token into it, and only its holder takes it away
 * (docs/formats/page-heads.md).
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { setTimeout as later } from 'node:timers/promises';
import { Refused } from '../refused.ts';
import { inHand, patiently } from './whole.ts';

/** A lock as old as this belongs to a program that is gone. */
const DEAD = 60_000;
const PATIENCE = 15_000;
const LOOK = 50;

/** `patience`: so many milliseconds one waits for somebody else. */
export interface Waits { patience?: number; now?(): number; pause?(ms: number): Promise<unknown> }

function make(path: string, words: string): boolean {
  try { writeFileSync(path, words, { flag: 'wx' }); return true; } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST' || inHand(e)) return false;
    throw e;
  }
}

/** Looks at the file first and at the clock then. */
function dead(path: string, now: () => number): boolean {
  try {
    const held = statSync(path, { throwIfNoEntry: false });
    return !!held && now() - held.mtimeMs > DEAD;
  } catch { return false; /* it is being taken away at this moment */ }
}

/** What can't be taken away now stays, and is dead in a minute. */
function gone(path: string): void {
  try { patiently(() => rmSync(path, { force: true })); } catch { /* the next one waits */ }
}

type Fell = (token: string) => boolean;
const fallen = (path: string, now: () => number, fell?: Fell): boolean => {
  if (dead(path, now)) return true;
  try { return !!fell?.(readFileSync(path, 'utf8')); } catch { return false; }
};

/** Only who holds `.clearing` may take a dead lock away, and looks again first: it may be a new one by now. */
function clearTheDead(lock: string, now: () => number, fell?: Fell): void {
  if (!fallen(lock, now, fell)) return;
  const clearing = `${lock}.clearing`;
  if (make(clearing, '')) {
    try { if (fallen(lock, now, fell)) gone(lock); } finally { gone(clearing); }
  } else if (dead(clearing, now)) gone(clearing); // who fell while clearing would shut everybody out for good
}

/** Your token, or nothing. `fell`: who knows more of the one that holds it than its age can say that it is gone. */
export function take(lock: string, now: () => number = Date.now, fell?: Fell): string | undefined {
  const token = `${process.pid} ${randomUUID()}`;
  if (make(lock, token)) return token;
  clearTheDead(lock, now, fell);
  return undefined;
}

/** Yours for another while. False: it is yours no longer. */
export function keep(lock: string, token: string): boolean {
  try {
    if (readFileSync(lock, 'utf8') !== token) return false;
    utimesSync(lock, new Date(), new Date());
    return true;
  } catch (e) { return inHand(e); }
}

/** False: it was yours no longer. You were too slow, and somebody else has it now. */
export function letGo(lock: string, token: string): boolean {
  try { if (patiently(() => readFileSync(lock, 'utf8')) !== token) return false; } catch { return false; }
  gone(lock);
  return true;
}

/** `job` runs while nobody else holds this page. The wait for it stops nothing else in this program. */
export async function held<T>(path: string, job: () => T | Promise<T>, { patience = PATIENCE, now = Date.now, pause = later }: Waits = {}): Promise<T> {
  const lock = `${path}.lock`;
  mkdirSync(dirname(path), { recursive: true });
  const end = now() + patience;
  let token = take(lock, now);
  while (!token) {
    if (now() > end) throw new Refused(`${basename(lock)} is held by somebody else. Try again in a minute.`);
    await pause(LOOK);
    token = take(lock, now);
  }
  try { return await job(); } finally { letGo(lock, token); }
}
