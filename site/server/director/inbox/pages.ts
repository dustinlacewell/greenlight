/**
 * What the patron does on the other pages of the site, a verdict, a heart, a remark, a file they bring, as a source of the
 * inbox. `greenlight watch --json` lists all there is, each thing with its id, and again whenever something is new.
 */
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../../../shared/folders.ts';
import { step, type Inbox, type Source } from './inbox.ts';
import { movedPages, type Watched } from './mover.ts';

/** `unnamed`: a verdict that names no file */
export interface Said { id: string; words: string; unnamed?: boolean }

export const pageWakes: Source<Said[]> = (said, now) => said.map(({ id, words }) => ({ id, from: 'page', words, at: now }));

const KINDS = ['note', 'comment', 'answer', 'verdict', 'heart', 'file'];
/** So long what was done is kept after it is gone from its page: a page that was put back brings it again. */
const KEPT = 30 * 24 * 3600_000;
/** The page an id comes from, as far as it says. */
const group = (id: string): string => id.split(':', id.startsWith('verdict:') ? 2 : 1).join(':');

/** Which of what was done can't come again. A page of which nothing is listed may only be unread: its ids stay. */
export function gonePages(inbox: Inbox, said: Said[], now: number): string[] {
  const here = new Set(said.map((s) => s.id));
  const read = new Set(said.map((s) => group(s.id)));
  return [...Object.entries(inbox.done), ...inbox.failed.map((f) => [f.id, f.at] as const)]
    .filter(([id, at]) => KINDS.includes(id.split(':')[0]) && !here.has(id) && read.has(group(id)) && now - at > KEPT)
    .map(([id]) => id);
}

/** All of one listing in one change. Pure. */
export function pagesCame(inbox: Inbox, said: Said[], watched: Watched | undefined, now: number): Inbox {
  const known = movedPages(inbox, said, watched, now);
  const came = step(known, { is: 'came', wakes: pageWakes(said, now) });
  return step(came, { is: 'forgot', ids: gonePages(came, said, now) });
}

/** Nothing where it is not there or broken. */
export function watched(root: string): Watched | undefined {
  const path = join(root, DIR.cache, 'greenlight', 'watch.json');
  try {
    const lines = JSON.parse(readFileSync(path, 'utf8')) as unknown;
    return Array.isArray(lines) ? { lines: lines.filter((l): l is string => typeof l === 'string'), at: statSync(path).mtimeMs } : undefined;
  } catch { return undefined; }
}

/** Runs until its time is up, and hands each listing to `listed`. Gives back its exit code. */
export type Watch = (root: string, signal: AbortSignal, listed: (said: Said[]) => void) => Promise<number | null>;

/** One line of its answer; nothing where it is no listing. */
export function listing(line: string): Said[] | undefined {
  try {
    const all = JSON.parse(line) as Said[];
    return Array.isArray(all) && all.every((s) => typeof s?.id === 'string' && typeof s.words === 'string') ? all : undefined;
  } catch { return undefined; }
}

/** The command of this very repository, whatever the PATH holds. */
const COMMAND = join(import.meta.dirname, '..', '..', '..', '..', 'command', 'main.ts');

export const greenlightWatch: Watch = (root, signal, listed) => new Promise((done, fail) => {
  const child = spawn(process.execPath, [COMMAND, 'watch', '--json', '--wait', '540'], { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'], signal });
  let half = '';
  child.stdout.setEncoding('utf8').on('data', (piece: string) => {
    const lines = (half + piece).split('\n');
    half = lines.pop()!;
    for (const line of lines) {
      const said = listing(line);
      if (said) listed(said);
    }
  });
  child.on('error', fail);
  child.on('close', done);
});
