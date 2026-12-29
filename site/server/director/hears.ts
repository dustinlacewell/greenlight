/**
 * What the patron does on the other pages of the site, a verdict, a heart, a remark, a file they bring, wakes the director
 * at once, where the settings say so (`director.hears`). `greenlight watch` finds it; it hands out each thing once.
 */
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { readSettings } from '../production.ts';
import { settingsOf } from './settings.ts';

/** `code` 0: `words` are new. 1: nothing came. Else it could not look. */
export interface Watched { code: number | null; words: string }
export type Watch = (root: string, signal: AbortSignal) => Promise<Watched>;

/** Pure. */
export const heardWords = (words: string): string => `[The site: the patron did this on the pages of the film just now. It is handed to you once. They see that it was kept, so write to them only if there is something to say; else write only [quiet], which is not shown.]\n\n${words.trim()}`;

/** Read anew each time, so it can be changed while the director runs. */
export function hears(root: string): boolean {
  try { return readSettings(settingsOf(root), root).production.hears; } catch { return false; }
}

const greenlightWatch: Watch = (root, signal) => new Promise((done, fail) => {
  const child = spawn('greenlight', ['watch', '--wait', '540'], { cwd: root, env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'], signal });
  let words = '';
  child.stdout.setEncoding('utf8').on('data', (piece: string) => { words += piece; });
  child.on('error', fail);
  child.on('close', (code) => done({ code, words }));
});

interface Hearing { root: string; tell(words: string): void; watch?: Watch; /** after a look that failed, and while it is switched off, in ms */ rest?: number }
/** Returns what ends it. */
export function keepHearing({ root, tell, watch = greenlightWatch, rest = 20_000 }: Hearing): () => void {
  const end = new AbortController();
  const { signal } = end;
  const wait = () => pause(rest, undefined, { signal }).catch(() => { /* it ends */ });
  void (async () => {
    let last = '';
    while (!signal.aborted) {
      if (!hears(root)) { await wait(); continue; }
      try {
        const { code, words } = await watch(root, signal);
        if (code === 0 && words.trim()) tell(heardWords(words));
        if (code !== 0 && code !== 1) throw new Error(`greenlight watch ended with ${code}`);
        last = '';
      } catch (e) {
        if (signal.aborted) return;
        // The same trouble is told once, not every few seconds.
        const why = (e as Error).message;
        if (why !== last) console.error('the pages are not listened to:', last = why);
        await wait();
      }
    }
  })();
  return () => end.abort();
}
