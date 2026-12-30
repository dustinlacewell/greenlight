/**
 * The director's hour. A production may name a page (`director.hour` in the settings); each hour the director is woken
 * and handed it. The setting is read anew each time, so it can be changed while the director runs, also by the director.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keptAllowance } from '../allowance/file.ts';
import { tokensLine } from '../allowance/words.ts';
import { inside } from '../http/safe.ts';
import { readSettings } from '../production.ts';
import { ownFile } from './keep.ts';
import { settingsOf } from './settings.ts';
import { writeWhole } from '../write/atomic.ts';

const HOUR = 3600_000;
const LOOK = 20_000;
/** What the director writes when the hour brought nothing for the patron. It is not shown. */
export const QUIET = '[quiet]';

/** `begin`: nobody counted before, or the clock was set back: the hour begins now. Pure. */
export function hourIs(last: number | undefined, now: number, every = HOUR): 'begin' | 'over' | 'runs' {
  if (last === undefined || last > now) return 'begin';
  return now - last >= every ? 'over' : 'runs';
}

/** Pure. `text`: what the page says; empty where it is not there. `tokens`: a line on what is left of the plan. */
export const hourWords = (page: string, text: string, tokens = ''): string => `[The site: an hour has passed. This is not from the patron. If you are in the middle of a step, finish it first. Do what the page \`${page}\` says, then go on with your work. What you write is shown to the patron: if there is nothing they need to hear, write only ${QUIET}, which is not shown.]\n\n${tokens && `${tokens}\n\n`}${
  text.trim() ? `<page path="${page}">\n${text.trim()}\n</page>` : `[That page is not there. Tell the patron once.]`}`;

/** The page of the hour as the settings name it now. A settings file that is being written names none. */
export function hourPage(root: string): string | undefined {
  try { return readSettings(settingsOf(root), root).production.hour || undefined; } catch { return undefined; }
}
const textOf = (root: string, page: string): string => {
  try { return readFileSync(inside(root, page) ?? join(root, page), 'utf8').replaceAll('\r\n', '\n'); } catch { return ''; }
};

/** When the last hour began, on this disk: a new start of the program, or of the computer, does not begin it anew. */
const lastFile = (root: string) => ownFile(root, 'hour.json');
export function lastHour(root: string): number | undefined {
  try { const { at } = JSON.parse(readFileSync(lastFile(root), 'utf8')) as { at?: unknown }; return typeof at === 'number' ? at : undefined; } catch { return undefined; }
}

interface Hours { root: string; tell(words: string): void; every?: number; look?: number; now?: () => number }
/** Hours that passed while the computer was off count as one. Returns what ends it. */
export function keepTheHour({ root, tell, every = HOUR, look = LOOK, now = Date.now }: Hours): () => void {
  const watch = setInterval(() => {
    const page = hourPage(root);
    if (!page) return;
    const is = hourIs(lastHour(root), now(), every);
    if (is === 'runs') return;
    // Written first: an hour that cannot be handed over is not tried again every few seconds.
    writeWhole(lastFile(root), `${JSON.stringify({ at: now() })}\n`);
    if (is === 'over') {
      const known = keptAllowance(root, now());
      tell(hourWords(page, textOf(root, page), known && tokensLine(known)));
    }
  }, look);
  return () => clearInterval(watch);
}
