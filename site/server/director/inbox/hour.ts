/** The director's hour, as a source of the inbox. A production may name a page (`director.hour` in the settings); each hour the director is woken and handed it. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keptAllowance } from '../../allowance/file.ts';
import { tokensLine } from '../../allowance/words.ts';
import { inside } from '../../base/inside.ts';
import { writeWhole } from '../../../../core/store/whole.ts';
import { ownFile } from '../../base/own-file.ts';
import { DIR } from '../../../shared/folders.ts';
import type { Box } from './box.ts';
import { step, type Inbox, type Source } from './inbox.ts';
import { wakeSettings } from './settings.ts';
import { QUIET } from '../../base/quiet.ts';

export const HOUR = 3600_000;

/** `begin`: nobody counted before, or the clock was set back: the hour begins now. Pure. */
export function hourIs(last: number | undefined, now: number, every = HOUR): 'begin' | 'over' | 'runs' {
  if (last === undefined || last > now) return 'begin';
  return now - last >= every ? 'over' : 'runs';
}

/** Pure. `text`: what the page says; empty where it is not there. `tokens`: a line on what is left of the plan. */
export const hourWords = (page: string, text: string, tokens = ''): string => `[The site: an hour has passed. This is not from the patron. If you are in the middle of a step, finish it first. Do what the page \`${page}\` says, then go on with your work. What you write is shown to the patron: if there is nothing they need to hear, write only ${QUIET}, which is not shown.]\n\n${tokens && `${tokens}\n\n`}${
  text.trim() ? `<page path="${page}">\n${text.trim()}\n</page>` : `[That page is not there. Tell the patron once.]`}`;

/** `last`: when the hour that runs began. */
export interface Hour { page: string; text: string; tokens: string; last: number | undefined; every: number; waiting: boolean }

/** Hours that pass while one waits, or while the computer is off, count as one. */
export const hourWakes: Source<Hour> = ({ page, text, tokens, last, every, waiting }, now) =>
  (page && !waiting && hourIs(last, now, every) === 'over' ? [{ id: `hour:${last}`, from: 'hour', words: hourWords(page, text, tokens), at: now }] : []);

/** An hour that began before the one that runs can't be over once more. */
export const goneHours = (inbox: Inbox, last: number | undefined): string[] =>
  [...Object.keys(inbox.done), ...inbox.failed.map((f) => f.id)].filter((id) => id.startsWith('hour:') && last !== undefined && id !== `hour:${last}`);

/** The page of the hour as the settings name it now. A settings file that is being written names none. */
export function hourPage(root: string): string | undefined {
  try { return wakeSettings(root).hour || undefined; } catch { return undefined; }
}
const textOf = (root: string, page: string): string => {
  try { return readFileSync(inside(root, page) ?? join(root, page), 'utf8').replaceAll('\r\n', '\n'); } catch { return ''; }
};

/** When the last hour began, on this disk: a new start of the program, or of the computer, does not begin it anew. */
const lastFile = (root: string) => ownFile(root, DIR.cache, 'hour.json');
export function lastHour(root: string): number | undefined {
  try { const { at } = JSON.parse(readFileSync(lastFile(root), 'utf8')) as { at?: unknown }; return typeof at === 'number' ? at : undefined; } catch { return undefined; }
}

/** One look at the clock. The hour is in the inbox before the next one begins to count. */
export async function hourTurn(root: string, box: Box, now: number, every = HOUR): Promise<void> {
  const page = hourPage(root);
  if (!page) return;
  const last = lastHour(root);
  const is = hourIs(last, now, every);
  if (is === 'runs') return;
  const known = keptAllowance(root, now);
  const waiting = box.read().items.some((i) => i.from === 'hour');
  const wakes = hourWakes({ page, text: textOf(root, page), tokens: (known && tokensLine(known)) || '', last, every, waiting }, now);
  await box.change((inbox) => step(step(inbox, { is: 'came', wakes }), { is: 'forgot', ids: goneHours(inbox, last) }));
  writeWhole(lastFile(root), `${JSON.stringify({ at: now })}\n`);
}
