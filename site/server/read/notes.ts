import { readNotes as linesOf, type Note as Line } from '../../../core/formats/notes.ts';
import type { Read } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';
import type { NoteMark } from '../../shared/types.ts';

/** `writing`: sent while its field was still open. */
export interface Note extends NoteMark { ts: number; when: string; id: string; words: string; pictures?: string[]; writing?: boolean }

/** One file is `file`; several, or a folder, are `files`. */
const filesOf = ({ files }: Line) => (files.length === 1 && !files[0].endsWith('/') ? { file: files[0] } : files.length ? { files } : {});

function noteOf(n: Line): Note {
  const { done, second, x, y, marked, pictures, finished, writing, before, answer, answeredAt } = n;
  return {
    ts: stamp(n.at), when: n.at, id: n.about, words: n.spoken, ...filesOf(n), ...(answeredAt ? { answered: stamp(answeredAt) } : {}),
    done, second, x, y, marked, pictures, finished, writing, before, answer,
  };
}
/** vision/notes.md as the site shows it. */
export function readNotes(text: string): Read<Note> {
  const { items, bad } = linesOf(text);
  return { items: items.map(noteOf), bad };
}
