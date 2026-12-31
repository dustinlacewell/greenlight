/**
 * A word of theirs gone on with, in its own place: the same line, the same hour, marked "finished 22:07". An answer
 * that stood on it stays behind it and the line is open again. No other line is touched.
 */
import { pages, DIR } from '../../shared/folders.ts';
import { join } from 'node:path';
import { allPictures } from '../../shared/pictures.ts';
import { ON_FILES, pictureMarks, picturesIn, readMarks, writeMarks } from '../../../core/formats/marks.ts';
import { joinSaid, splitSaid, type Again } from '../../shared/said.ts';
import { TYPED } from '../read/verdicts.ts';
import { readNotes } from '../read/notes.ts';
import { NOTE, SPOT } from '../../../core/formats/notes.ts';
import { flat } from '../../../core/formats/text.ts';
import { changePage, TEXT } from '../../../core/store/page.ts';
import { clockText } from '../../../core/formats/times.ts';
import { arrowless } from './notes.ts';
import { verdictsOf } from '../../../core/production.ts';

/** `pictures`: more of them, by their paths. */
export interface Going { said: string; at: Date; writing?: boolean; pictures?: string[] }

/** "22:07"; on another day than the word's own, with the day. */
const hourOf = (at: Date, when: string) => clockText(at).replace(`${when.slice(0, 10)} `, '');

/** The notes with the word gone on with; undefined where no line holds it. Pure. */
export function finishNote(text: string, ref: Again, go: Going): string | undefined {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const end = lines[i].endsWith('\r') ? '\r' : '';
    const m = NOTE.exec(lines[i].slice(0, lines[i].length - end.length));
    if (!m || m[2] !== ref.when || m[3] !== ref.key) continue;
    const words = readNotes(lines[i]).items[0]?.words;
    if (words === undefined) continue;
    const { head, said } = splitSaid(words);
    if (said !== ref.said) continue;
    const done = m[1] !== ' ';
    let body = m[4];
    let answer: string | undefined;
    const arrow = done ? body.indexOf(' -> ') : -1;
    if (arrow >= 0) [body, answer] = [body.slice(0, arrow), body.slice(arrow + 4).trim()];
    const marked = readMarks(body);
    const file = ON_FILES.exec(marked.rest)?.[0] ?? '';
    const front = SPOT.exec(marked.rest)![0];
    const pictures = allPictures(marked.pictures, go.pictures);
    const changed = go.said !== said || pictures?.length !== marked.pictures?.length;
    const open = !done || changed;
    const before = changed && done ? [marked.before, answer || 'done'].filter(Boolean).join('; then ') : marked.before;
    const rest = writeMarks({
      rest: `${front}${joinSaid(head, go.said)}${file}`, before, writing: go.writing, marked: marked.marked, pictures,
      finished: changed && !go.writing ? hourOf(go.at, m[2]) : marked.finished,
    });
    lines[i] = `- [${open ? ' ' : m[1]}] ${m[2]} | ${m[3]} | ${rest}${!open && answer !== undefined ? ` -> ${answer}` : ''}${end}`;
    return lines.join('\n');
  }
  return undefined;
}

/** The same on a verdict page: the quoted words of the one entry on that film, typed here at that hour. Pure. */
export function finishVerdict(page: string, ref: Again, go: Going): string | undefined {
  const blocks = page.split(/^(?=## )/m);
  for (const [i, block] of blocks.entries()) {
    if (!block.includes(`- **the work:** \`${ref.key}\``)) continue;
    const m = /^(- \*\*words:\*\* )"([^"\n]*)" \(([^)\n]*)\)/m.exec(block);
    if (!m || m[2] !== ref.said || !m[3].startsWith(ref.when) || !TYPED.test(m[3])) continue;
    const said = go.said.replace(/"/g, "'");
    const changed = said !== m[2];
    let note = m[3].replace(/; still writing/, '');
    if (changed && !go.writing) note = `${note.replace(/; finished [^;]+/, '')}; finished ${hourOf(go.at, ref.when)}`;
    if (go.writing) note += '; still writing';
    const old = /^- \*\*pictures:\*\* (.*)\n/m.exec(block);
    const pictures = allPictures(picturesIn(old?.[1]), go.pictures);
    const line = pictures ? `\n- **pictures:**${pictureMarks(pictures)}` : '';
    blocks[i] = (old ? block.replace(old[0], '') : block).replace(m[0], () => `${m[1]}"${said}" (${note})${line}`);
    return blocks.join('');
  }
  return undefined;
}

/** Writes the whole page at once. False when the word is not where it was: then the caller keeps it another way. */
export async function finishWord(root: string, ref: Again, said: string, writing = false, pictures: string[] = [], at = new Date()): Promise<boolean> {
  const notes = ref.page === 'notes';
  if (!notes && !/^[\w-]+$/.test(ref.page)) return false;
  const path = join(root, notes ? pages.notes : verdictsOf({ paths: DIR }, ref.page));
  let found = false;
  await changePage(path, TEXT, (old) => {
    const next = (notes ? finishNote : finishVerdict)(old, ref, { said: arrowless(flat(said)), at, writing, pictures });
    found = next !== undefined;
    return next ?? old;
  });
  return found;
}
