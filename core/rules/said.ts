/**
 * Everything the patron has said and brought, each with a name of its own: what `greenlight watch` hands out. The name
 * belongs to the thing (its page, its time, its file), never to the sentence that tells of it. Pure.
 */
import type { HeartRow } from '../formats/hearts.ts';
import type { Note } from '../formats/notes.ts';
import type { Question } from '../formats/questions.ts';
import { workOf, type Verdict } from '../formats/verdicts.ts';
import { shortOf } from './signs.ts';

/** `unnamed`: a verdict that names no file. */
export interface Said { id: string; words: string; unnamed?: boolean }

/** Two things of one name: the later ones are counted. */
export function numbered(all: readonly Said[]): Said[] {
  const seen = new Map<string, number>();
  return all.map((one) => {
    const n = (seen.get(one.id) ?? 0) + 1;
    seen.set(one.id, n);
    return n === 1 ? one : { ...one, id: `${one.id}#${n}` };
  });
}

export const noteSaid = (n: Note): Said => ({ id: `note:${n.about}:${n.at}:${shortOf(n.spoken)}`, words: `note, ${n.about}: ${n.words} (${n.at})` });
export const answerSaid = ({ sign, question, answer = '' }: Question): Said => ({ id: `answer:${sign}:${shortOf(answer)}`, words: `answer to "${question}": ${answer}` });
export const verdictSaid = (page: string, v: Verdict): Said => ({
  id: `verdict:${page}:${v.at}:${workOf(v)}`, words: `verdict, ${v.grade}: "${v.words}" ${workOf(v)} (${v.at})${v.pictures && ` ${v.pictures}`}`, ...(v.file ? {} : { unnamed: true }),
});
export const heartSaid = (h: HeartRow): Said => ({ id: `heart:${h.file}:${h.at}`, words: `heart: ${h.file} (${h.at})` });
/** A file they laid into the intake. */
export const broughtSaid = (name: string, size: number, what: string): Said => ({ id: `file:${name}:${size}`, words: `file: ${name} ${what}` });
