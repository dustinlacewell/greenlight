/** What the site writes is written one at a time, and once: the same answer or try, sent again, finds itself in the ledger. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Again } from '../../shared/said.ts';
import { cacheRoot } from '../media/small.ts';
import { writeWhole } from './atomic.ts';

export const ledgerAt = (root: string): string => join(cacheRoot(root), 'answers.json');
const MOST = 1000;

let tail: Promise<unknown> = Promise.resolve();
/** One change at a time: the verdict tool reads a page and writes it anew, and two at once would lose one. */
export function oneAtATime<T>(job: () => T | Promise<T>): Promise<T> {
  const next = tail.then(job);
  tail = next.catch(() => {});
  return next;
}

/** What was written for one answer. A number: written, with no place kept. `gave`: what a try was answered with. */
export interface Done { at: number; thing: string; wrote?: Again; gave?: unknown }
export type Ledger = Record<string, Done | number>;

export function ledger(root: string): Ledger {
  try { return JSON.parse(readFileSync(ledgerAt(root), 'utf8') || '{}'); } catch { return {}; }
}
export const keepLedger = (root: string, all: Ledger) =>
  writeWhole(ledgerAt(root), JSON.stringify(Object.fromEntries(Object.entries(all).slice(-MOST))));

/** `id`: the name of this try; a page from before has none, and is written each time. */
export function once<T>(root: string, id: unknown, job: () => T | Promise<T>): Promise<T> {
  return oneAtATime(async () => {
    if (typeof id !== 'string' || !/^[\w-]{6,60}$/.test(id)) return job();
    const before = ledger(root)[id];
    if (before) return (typeof before === 'object' ? before.gave : undefined) as T;
    const gave = await job();
    keepLedger(root, { ...ledger(root), [id]: { at: Date.now(), thing: '', gave } });
    return gave;
  });
}
