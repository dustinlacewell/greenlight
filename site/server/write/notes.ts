import { TAKEN_OFF } from '../model/greens.ts';
import { ID, pages } from '../../shared/folders.ts';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitSaid, writeMarks, type Again } from '../../shared/said.ts';
import { readNotes, type Note } from '../read/notes.ts';
import { onFiles, namedFiles } from '../../shared/on-files.ts';
import type { NoteRequest } from '../../shared/types.ts';
import { GREEN_WORDS } from '../../src/ui/green.ts';
import { flat, unix } from '../read/text.ts';
import { locked, writeWhole } from './atomic.ts';
import { Refused } from './ops.ts';
import { layPictures } from './pictures.ts';

const HEAD = `---
what: the patron's notes on the film, its areas and its pieces
state: raw
basis: seen
from: written by the site as they are typed
---
# Notes

`;
/** An answer stands behind the first " -> " of a line, so their own words never hold one. */
export const arrowless = (words: string): string => words.replaceAll(' -> ', ' \u2192 ');
/** A marked frame is one frame: its second is written so that it finds it again. */
const exact = (second: number) => second.toFixed(3).replace(/0{1,2}$/, '');
const two = (n: number) => String(n).padStart(2, '0');
export const clockText = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;

/**
 * "- [ ] <date time> | <id> | @12.4s (x,y) words [on `file`] {of a try} {marked its picture} {picture one they sent}". A
 * marked frame or a picture may stand without words. `every`: each of the files is named, also where they are many.
 */
export function noteLine(n: NoteRequest, at: Date, pictures: string[] = [], every = false): string {
  const words = arrowless(flat(n.words));
  if (!words && !n.marked && !pictures.length) throw new Refused('the note is empty');
  if (!ID.test(n.id)) throw new Refused('that is not the name of a thing');
  const second = Number.isFinite(n.second) ? `@${n.marked ? exact(n.second!) : n.second!.toFixed(1)}s ` : '';
  const at01 = (v: number) => Math.max(0, Math.min(1, v)).toFixed(3);
  const point = Number.isFinite(n.x) && Number.isFinite(n.y) ? `${second ? '' : '@'}(${at01(n.x!)},${at01(n.y!)}) ` : '';
  const listed = !n.file && Array.isArray(n.files) ? n.files.map(String) : [];
  const several = every ? [...new Set(listed)] : namedFiles(listed);
  const file = onFiles(n.file && (second || point || n.named) ? [n.file] : several);
  const said = `${second}${point}${words}`.trimEnd();
  return `- [ ] ${clockText(at)} | ${n.id} | ${writeMarks({ rest: `${said}${file}`, marked: n.marked, pictures })}`;
}

/** The open notes a green light wrote on this shot, closed: the light was taken off or changed. Pure. */
export function closeGreen(text: string, id: string, at: Date): string {
  const labels = Object.values(GREEN_WORDS).join('|');
  const open = new RegExp(`^- \\[ \\](?= [^|]+\\| ${id.replace('/', '\\/')} \\| (?:${labels})(?:: |$))(.*)$`, 'gm');
  return text.replace(open, `- [x]$1 -> ${TAKEN_OFF}, ${clockText(at)}`);
}

export function closeGreenNotes(root: string, id: string, at = new Date()): void {
  const path = join(root, pages.notes);
  if (!existsSync(path)) return;
  locked(path, () => {
    const old = unix(readFileSync(path, 'utf8'));
    const next = closeGreen(old, id, at);
    if (next !== old) writeWhole(path, next);
  });
}

const again = (written: Note): Again => ({ page: 'notes', when: written.when, key: written.id, said: splitSaid(written.words).said });

/** The line that names this picture of theirs, where it is written already. */
export function noteMarked(root: string, marked: string): Again | undefined {
  let text: string;
  try { text = unix(readFileSync(join(root, pages.notes), 'utf8')); } catch { return undefined; }
  const written = readNotes(text).items.find((n) => n.marked === marked);
  return written && again(written);
}

/** The line it wrote, as it can be gone on with. */
export function addNote(root: string, note: NoteRequest, at = new Date(), every = false): Again {
  // The pictures first and the line last, so that a line never names what is not there.
  const line = noteLine(note, at, layPictures(root, note.id, clockText(at), note.pictures), every);
  const path = join(root, pages.notes);
  locked(path, () => {
    const old = existsSync(path) ? unix(readFileSync(path, 'utf8')) : HEAD;
    writeWhole(path, `${old.replace(/\n*$/, '\n')}${line}\n`);
  });
  return again(readNotes(line).items[0]);
}
