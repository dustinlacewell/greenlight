/** vision/notes.md: what the patron remarks, one line each (docs/formats/notes.md). Pure. */
import { decides, inWords } from './answers.ts';
import { readMarks, takeOnFiles } from './marks.ts';
import { unix, type Read } from './text.ts';

/** `spoken`: the line as the site wrote it, without the second, the point, the files and the marks. `words`: with all of them. */
export interface Note {
  at: string;
  about: string;
  done: boolean;
  words: string;
  spoken: string;
  files: string[];
  /** where in the film or the picture it was said */
  second?: number;
  x?: number;
  y?: number;
  /** the frame they drew on */
  marked?: string;
  pictures?: string[];
  finished?: string;
  writing?: boolean;
  /** what was answered before they went on with it */
  before?: string;
  answer?: string;
  /** older answers, and those written by hand, have no time */
  answeredAt?: string;
  line: string;
}

/** A line of the page: its box, its time, what it is about, and the rest. */
export const NOTE = /^- \[( |x|X)\] (\d{4}-\d\d-\d\d \d\d:\d\d) \| ([\w-]+(?:\/[\w-]+)?) \| ([^\n]*)$/;
/** The second and the point in front of the words: `@12.4s (0.412,0.700) `, or `@(0.412,0.700) ` without a second. */
export const SPOT = /^(?:@([\d.]+)s\s*|@(?=\())?(?:\(([\d.]+),\s*([\d.]+)\)\s*)?/;

/** "- [ ] <date time> | <thing> | @12.4s (x,y) words [on `file`] {marked its picture} {picture one they sent} -> answer (<date time>)". */
export function readNotes(page: string): Read<Note> {
  const out: Read<Note> = { items: [], bad: [] };
  for (const line of unix(page).split('\n')) {
    if (!line.startsWith('- [')) continue;
    const m = NOTE.exec(line);
    if (m) out.items.push(noteOf(line, m));
    else out.bad.push(`notes.md: a line is not in its shape: ${line.slice(0, 60)}`);
  }
  return out;
}
export const notes = (page: string): Note[] => readNotes(page).items;

function noteOf(line: string, [, box, at, about, rest]: RegExpExecArray): Note {
  const done = box !== ' ';
  const arrow = done ? rest.indexOf(' -> ') : -1;
  const words = arrow < 0 ? rest : rest.slice(0, arrow);
  const came = arrow < 0 ? undefined : rest.slice(arrow + 4).trim();
  const timed = came && /^([^\n]*?) \((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(came);
  const { rest: marksOff, ...marks } = readMarks(words);
  const { rest: filesOff, files } = takeOnFiles(marksOff);
  const m = SPOT.exec(filesOff)!;
  const number = (text?: string) => (text === undefined ? undefined : Number(text));
  return {
    at, about, done, words, spoken: filesOff.slice(m[0].length).trim(), files, second: number(m[1]), x: number(m[2]), y: number(m[3]), ...marks,
    answer: timed ? timed[1] : came, ...(timed ? { answeredAt: timed[2] } : {}), line,
  };
}

/** Nobody has said yet what came of it. */
export const waits = (n: Note): boolean => !n.done && !n.answer;
/** It answers a choice between options. */
export const answersChoice = (n: Note): boolean => decides(n.spoken) || inWords(n.spoken);
export const answered = (line: string, answer: string, at: string): string => `${line.replace('- [ ]', () => '- [x]')} -> ${answer} (${at})`;
