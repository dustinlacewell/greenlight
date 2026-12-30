/**
 * A drawing on a picture that went out with a mark, or as the answer to a card: the lines the site writes for it, and
 * the mark and its drawing as one entry of the talk. Pure.
 */
import type { Entry } from './types.ts';
import type { Grade } from '../../core/formats/verdicts.ts';

const withWords = (head: string, words: string) => (words.trim() ? `${head}: ${words.trim()}` : head);

/** What they typed beside the drawing and what they typed at the card, as one. */
export function joinWords(a: string, b: string): string {
  const [one, two] = [a.trim(), b.trim()];
  return one && two ? `${one}${/[.!?…,;:]$/.test(one) ? '' : '.'} ${two}` : one || two;
}

export const onOptionLine = (n: number, words: string): string => withWords(`Drawn on option ${n}`, words);
export const markLine = (grade: Grade, words: string): string => withWords(grade, words);

const MARKED = /^(loved|liked|mixed|refused)(?:: |$)/;
/** both are written in the same moment; their times are kept to the minute */
const NEAR = 3 * 60_000;

/** The mark stands on its verdict page and the words with the drawing in the notes: to them it is one answer. */
export function marksWithDrawings(entries: Entry[]): Entry[] {
  const gone = new Set<Entry>();
  const out = entries.map((e) => {
    const grade = e.kind === 'patron' && e.note?.marked && e.note.second === undefined ? MARKED.exec(e.body)?.[1] : undefined;
    if (!grade) return e;
    const mark = entries.find((v) => !gone.has(v) && v.kind === 'patron' && !v.note && v.grade === grade && !v.body && v.file === e.note!.file && Math.abs(v.ts - e.ts) <= NEAR);
    if (!mark) return e;
    gone.add(mark);
    return { ...e, grade: mark.grade, body: e.body.replace(MARKED, ''), file: mark.file, came: mark.came, links: [...new Set([...e.links, ...mark.links])] };
  });
  return gone.size ? out.filter((e) => !gone.has(e)) : entries;
}
