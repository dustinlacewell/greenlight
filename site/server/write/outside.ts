/** What a director from outside says through the site: its words, and the files it wants to be seen, each brought to a place the page can show. */
import { copyFileSync, mkdirSync, realpathSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { ext, kindOf } from '../../../core/formats/kinds.ts';
import { OUTSIDE } from '../../../core/formats/outside.ts';
import { clockText } from '../../../core/formats/times.ts';
import { mailboxIn } from '../../../core/outside.ts';
import { Refused } from '../../../core/refused.ts';
import { answered, shownIn, signed } from '../../../core/rules/outside.ts';
import { isFile } from '../../../core/store/files.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { mediaPath } from '../../shared/embeds.ts';
import { DIR } from '../../shared/folders.ts';
import { pictureName } from '../../shared/pictures.ts';
import { ownFile } from '../base/own-file.ts';
import { inside } from '../base/inside.ts';

/** Only a director behind its bridge asks for the notes themselves: it is awake. */
export const wasAsked = (root: string, now = Date.now()): void => writeWhole(ownFile(root, DIR.cache, OUTSIDE.asked), `${JSON.stringify({ at: now })}\n`);
export const mailbox = (root: string) => mailboxIn(ownFile(root, DIR.cache, ''));

/** Where a file lies, and how the page can name it; `copy`: only once it has been copied there. */
interface Placed { from: string; path: string; copy: boolean }
function placed(root: string, written: string, when: string): Placed {
  const from = resolve(root, written);
  if (!isFile(from)) throw new Refused(`Nothing was sent: there is no file ${written}`);
  const path = relative(realpathSync(root), realpathSync(from)).replaceAll('\\', '/');
  const here = !!inside(root, path);
  // A bracket in a name would end the line that shows it.
  if (here && (!kindOf(path) || (mediaPath(path) && !/[()]/.test(path)))) return { from, path, copy: false };
  if (!kindOf(from)) throw new Refused(`Nothing was sent: ${written} lies outside of the production, and only pictures, films and sounds are brought in from there`);
  return { from, path: `${pictureName('film', when, randomBytes(6).toString('hex'))}.${ext(from)}`, copy: true };
}

/** A path as it stands in the words, and not as the end or the beginning of a longer one. */
const spelled = (written: string): RegExp => new RegExp(`(?<![\\w./\\\\:-])${written.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w/\\\\-]|\\.\\w)`, 'g');
const line = (path: string, from: string): string => (kindOf(path) ? `![${basename(from).replace(/\.[^.]*$/, '').replace(/[[\]]/g, '')}](${path})` : `\`${path}\``);

export interface Post { text: string; files: string[]; /** the number of the newest thing it has read */ replyTo?: number }
export async function sayFromOutside(root: string, { text, files, replyTo }: Post, now = new Date()): Promise<{ id: string }> {
  const box = mailbox(root);
  if (replyTo !== undefined && replyTo > box.latest()) throw new Refused(`Nothing was sent: there is no note ${replyTo}`);
  const found = new Map([...new Set([...shownIn(text), ...files])].map((written) => [written, placed(root, written, clockText(now))]));
  let words = text.trim();
  // A long path first: a short one may be a part of it.
  for (const [written, { from, path }] of [...found].sort(([a], [b]) => b.length - a.length)) {
    const before = words;
    for (const spelling of [written, from, from.replaceAll('\\', '/')]) if (spelling !== path) words = words.replace(spelled(spelling), () => path);
    if (before === words && !spelled(path).test(words)) words += `${words ? '\n' : ''}${line(path, from)}`;
  }
  if (!words) throw new Refused('Nothing was sent: the message is empty');
  for (const { from, path, copy } of found.values()) if (copy) { mkdirSync(dirname(join(root, path)), { recursive: true }); copyFileSync(from, join(root, path)); }
  const { id } = await box.say({ at: +now, words }, ({ quiet: _, ...sign }) => (replyTo === undefined ? signed(sign, { now: +now }) : answered(sign, replyTo, +now)));
  return { id };
}
