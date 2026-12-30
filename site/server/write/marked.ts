/**
 * A frame or a picture they marked: a note like any other, and beside it two files of one name in the marks folder of its piece: the
 * picture with their drawing on it, which opens anywhere, and the lines themselves. The files first and the line last,
 * so that a line never names what is not there; the same answer sent again writes over its own files.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { frameOf, secondOf } from '../../shared/frame.ts';
import { markedName } from '../../shared/marked.ts';
import type { Again } from '../../shared/said.ts';
import type { DrawnFrame } from '../../shared/types.ts';
import { drawnFrame, drawnPicture } from '../media/frame.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { sounds } from '../media/sound.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import { clockText } from '../../../core/formats/times.ts';
import { addNote, noteMarked } from './notes.ts';

const films = sounds();

/** `line`: the note as the site writes it, where it says more than their words. */
export interface Marking { id: string; at: number; thing: string; file: string; words: string; line?: string; frame: DrawnFrame; pictures?: string[] }

/** The second that is meant, and the picture with their drawing; no picture where the file is gone. */
async function drawnOn(full: string, { file, frame: { second = 0, lines } }: Marking): Promise<{ second?: number; picture?: Buffer }> {
  const there = existsSync(full);
  if (kindOf(file) === 'image') return { picture: there ? await drawnPicture(full, lines) : undefined };
  const film = there ? await films.info(full).catch(() => undefined) : undefined;
  const exact = film?.fps ? secondOf(frameOf(second, film), film) : second;
  return { second: exact, picture: film && (await drawnFrame(full, exact, film, lines)) };
}

export async function addMarked(root: string, a: Marking): Promise<Again> {
  const full = join(root, a.file);
  const { second, picture } = await drawnOn(full, a);
  const name = markedName(a.thing, clockText(new Date(a.at)), second, a.id);
  writeWhole(join(root, `${name}.json`), `${JSON.stringify({ file: a.file, second, words: a.words, strokes: a.frame.lines })}\n`);
  if (picture) writeWhole(join(root, `${name}.png`), picture);
  const marked = `${name}.${picture ? 'png' : 'json'}`;
  // An answer that was cut off after this line and comes again finds it here.
  return noteMarked(root, marked) ?? addNote(root, { id: a.thing, words: a.line ?? a.words, file: a.file, second, named: true, marked, pictures: a.pictures });
}
