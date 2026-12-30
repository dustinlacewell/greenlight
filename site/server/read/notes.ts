import { stamp } from '../../../core/formats/times.ts';
import { unix, type Read } from '../../../core/formats/text.ts';
import { readMarks } from '../../shared/said.ts';
import { readOnFiles } from '../../shared/on-files.ts';
import type { NoteMark } from '../../shared/types.ts';

/** `writing`: sent while its field was still open. */
export interface Note extends NoteMark { ts: number; when: string; id: string; words: string; pictures?: string[]; writing?: boolean }

/** vision/notes.md: "- [ ] <date time> | <id> | @12.4s (x,y) words [on `file`] {of a try} {marked its picture} {picture one they sent} -> answer". */
export function readNotes(text: string): Read<Note> {
  const out: Read<Note> = { items: [], bad: [] };
  for (const line of unix(text).split('\n')) {
    if (!line.startsWith('- [')) continue;
    const m = /^- \[( |x|X)\] (\d{4}-\d\d-\d\d \d\d:\d\d) \| ([\w-]+(?:\/[\w-]+)?) \| (.*)$/.exec(line);
    if (!m) {
      out.bad.push(`notes.md: a line is not in its shape: ${line.slice(0, 60)}`);
      continue;
    }
    const done = m[1] !== ' ';
    let rest = m[4];
    let answer: string | undefined;
    const arrow = done ? rest.indexOf(' -> ') : -1;
    if (arrow >= 0) [rest, answer] = [rest.slice(0, arrow), rest.slice(arrow + 4).trim()];
    // "what came of it (2027-03-02 14:31)", as under a verdict. A line answered by hand may have no time.
    const at = answer && /^(.*?) \((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(answer);
    if (at) answer = at[1];
    const marked = readMarks(rest);
    rest = marked.rest;
    const second = /^@([\d.]+)s\s*/.exec(rest);
    if (second) rest = rest.slice(second[0].length);
    else rest = rest.replace(/^@(?=\()/, '');
    const point = /^\(([\d.]+),\s*([\d.]+)\)\s*/.exec(rest);
    if (point) rest = rest.slice(point[0].length);
    const on = readOnFiles(rest);
    rest = on.rest;
    out.items.push({
      ts: stamp(m[2]), when: m[2], id: m[3], words: rest.trim(), done, answer, ...(at ? { answered: stamp(at[2]) } : {}), file: on.file, files: on.files, marked: marked.marked, pictures: marked.pictures,
      finished: marked.finished, writing: marked.writing, before: marked.before, second: second ? +second[1] : undefined, x: point ? +point[1] : undefined, y: point ? +point[2] : undefined,
    });
  }
  return out;
}
