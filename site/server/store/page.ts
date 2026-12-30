/** A page that is read to be written anew: read, changed and written with nobody in between. The command's twin: `change_page` in disk.py. */
import { readFileSync } from 'node:fs';
import { unix } from '../read/text.ts';
import { Refused } from '../base/refused.ts';
import { held, type Waits } from './lock.ts';
import { patiently, writeWhole } from './whole.ts';

/** Both pure. `parse('')` is the empty page. */
export interface Format<T> { parse(text: string): T; print(rows: T): string }
export const TEXT: Format<string> = { parse: unix, print: (text) => text };

/** A byte order mark stays: the format knows what to make of it. */
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

const unreadable = (path: string, e: unknown): Refused =>
  new Refused(`${e instanceof Refused ? e.message.replace(/\.$/, '') : 'a page cannot be read, so nothing was changed'}: ${path}`);

/** A page that is not there is empty. One that is there and cannot be read is never taken for an empty one. */
export function readPage<T>(path: string, parse: (text: string) => T): T {
  let text = '';
  try { text = UTF8.decode(patiently(() => readFileSync(path))); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw unreadable(path, e);
  }
  try { return parse(text); } catch (e) { throw unreadable(path, e); }
}

/** `change` gives back what shall stand there; the very thing it was given: nothing is written. */
export function changePage<T>(path: string, format: Format<T>, change: (rows: T) => T, waits?: Waits): Promise<T> {
  return held(path, () => {
    const rows = readPage(path, format.parse);
    const next = change(rows);
    if (next !== rows) writeWhole(path, format.print(next));
    return next;
  }, waits);
}
