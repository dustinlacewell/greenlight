/**
 * The makers of a director from outside. Its program tells us nothing of them, so each is known by its commands: they begin
 * a job, carry its name, or touch a place of that name (docs/formats/outside.md). It is at work until it hands in, sleeps, or was not heard for a while.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { AtWork } from '../../shared/director.ts';
import { pages } from '../../shared/folders.ts';
import { newsDisk } from '../news/disk.ts';
import { masked } from './mask.ts';

/** When one fell asleep is kept in whole seconds. */
const SECOND = 1000;
const UNHEARD = 15 * 60_000;

const BEGINS = /\bgreenlight(?:\.exe)?["']?\s+begin\s+([a-z0-9][a-z0-9-]*)(?=[\s`'";]|$)/;
const CARRIES = /\bGREENLIGHT_ME["']?\s*[=:]\s*["']?([a-z0-9][a-z0-9-]*)(?=[\s"';&]|$)/;
/** Whose command it is; the director's own names nobody. `command`: with our command under its own name. Pure. */
export function jobOf(command: string): string | undefined {
  const job = (BEGINS.exec(command) ?? CARRIES.exec(command))?.[1];
  return job === 'director' ? undefined : job;
}
/** The one of these jobs whose name a file or folder in it bears, as in `cache/crane-wind/a.png`; two of them name nobody. Pure. */
export function jobIn(words: string, jobs: Iterable<string>): string | undefined {
  const names = new Set(words.split(/[\s"'`;|<>(){}$,*=\\/]+/).map((part) => part.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/^[_.-]+|[_.-]+$/g, '')));
  const there = [...jobs].filter((job) => names.has(job));
  return there.length === 1 ? there[0] : undefined;
}
/** The command without the name that is put before it. Pure. */
export const unnamed = (command: string): string => command.replace(/^\s*(?:export\s+|\$env:)?GREENLIGHT_ME\s*=\s*\S+?\s*(?:;|&&|\s)\s*(?=\S)/, '');

/** A job in plain words. */
export const jobWords = (job: string): string => `${job[0].toUpperCase()}${job.slice(1).replaceAll('-', ' ')}`;

/** Whether it has ended since its last command began. */
export type Ended = (job: string, last: number) => boolean;
export function endedIn(root: string): Ended {
  const disk = newsDisk(root);
  const folder = join(root, pages.handIns);
  function handedIn(job: string, last: number): boolean {
    let files: string[];
    try { files = readdirSync(folder).filter((f) => f.endsWith(`-${job}.json`)); } catch { return false; }
    return files.some((f) => {
      const path = join(folder, f);
      if ((statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0) < last) return false;
      // The name of another job can end like this one's.
      try { return (JSON.parse(readFileSync(path, 'utf8')) as { job?: unknown }).job === job; } catch { return false; }
    });
  }
  function sleeps(job: string, last: number): boolean {
    try { return (disk.marks(job).asleep?.since ?? 0) >= Math.floor(last / SECOND) * SECOND; } catch { return false; }
  }
  return (job, last) => handedIn(job, last) || sleeps(job, last);
}

/** `began`: its last command. `heard`: its last sign of any kind */
interface One { since: number; began: number; heard: number; doing: string }
export function makersOutside(ended: Ended, now: () => number) {
  const all = new Map<string, One>();
  const gone = (job: string, one: One): boolean => now() - one.heard >= UNHEARD || ended(job, one.began);
  return {
    begins(job: string, at: number, doing: string): void {
      const known = all.get(job);
      all.set(job, { since: known && at - known.heard < UNHEARD ? known.since : at, began: at, heard: at, doing: masked(doing) });
    },
    /** Whose call that bears no name is, by the places in it: only one at work, for the director looks at what is handed in. */
    ofPlace(words: string): string | undefined {
      return jobIn(words, [...all].filter(([job, one]) => !gone(job, one)).map(([job]) => job));
    },
    ends(job: string, at: number): void { const one = all.get(job); if (one) one.heard = Math.max(one.heard, at); },
    /** Those at work, the longest first. */
    list(): AtWork[] {
      for (const [job, one] of all) if (gone(job, one)) all.delete(job);
      return [...all].sort(([, a], [, b]) => a.since - b.since).map(([job, { since, doing }]) => ({ id: job, what: jobWords(job), maker: true, job, since, doing }));
    },
  };
}
export type MakersOutside = ReturnType<typeof makersOutside>;
