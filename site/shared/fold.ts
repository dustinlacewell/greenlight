/**
 * A card of options writes a wordless verdict for each mark and one note that names them all. In the talk they are one
 * entry: "1 liked, 3 loved: words". Pure.
 */
import type { Entry } from './types.ts';
import type { Grade } from '../../core/formats/verdicts.ts';
import { oneWork } from './one-work.ts';

const HEAD = /^(?:Judged [1-9]|About the [1-9]) options: /;
const MARKS = /^([1-9] (?:loved|liked|mixed|refused|not judged)(?:, [1-9] (?:loved|liked|mixed|refused|not judged))*)(?::\s*(.*))?$/s;
/** the verdicts of one card are written in the seconds before its note; their times are kept to the minute */
const NEAR = 3 * 60_000;
const BEST: Grade[] = ['loved', 'liked', 'mixed', 'refused'];

const isCardNote = (e: Entry) => e.kind === 'patron' && !!e.note && HEAD.test(e.body);

/** The words of the folded entry: the marks given, then what they said. */
export function cardWords(body: string): string {
  const rest = body.replace(HEAD, '');
  if (body.startsWith('About')) return rest;
  const m = MARKS.exec(rest);
  if (!m) return rest;
  const marks = m[1].split(', ').filter((o) => !o.endsWith('not judged')).join(', ');
  return m[2] ? `${marks}: ${m[2]}` : marks;
}

const markedOn = (note: Entry, v: Entry): boolean => {
  const n = /: option ([1-9])$/.exec(v.title ?? '')?.[1];
  return !!n && v.kind === 'patron' && !!v.grade && !v.body && Math.abs(v.ts - note.ts) <= NEAR && v.links.some((l) => note.links.includes(l))
    && new RegExp(`\\b${n} ${v.grade}\\b`).test(note.body);
};

/** what the older cards of options wrote before their words */
const OLD = /^(?:Picked options? ([1-9](?:,? (?:and )?[1-9])*) of [1-9]|None of the [1-9])(?::\s*|\.?$)/;

/** An older choice without its head: their own words are what they know it by. */
export function bare(body: string): string {
  const m = OLD.exec(body);
  if (!m) return body;
  return body.slice(m[0].length) || (m[1] ? `Picked ${m[1]}.` : 'None of them.');
}

const unheaded = (e: Entry): Entry => (e.kind === 'patron' && OLD.test(e.body) ? { ...e, body: bare(e.body) } : e);

export function foldCards(all: Entry[]): Entry[] {
  const entries = all.map(unheaded);
  const notes = entries.filter(isCardNote);
  if (notes.length === 0) return oneWork(entries);
  const gone = new Set<string>();
  const whole = new Map<string, Entry>();
  for (const note of notes) {
    const marks = entries.filter((v) => !gone.has(v.id) && markedOn(note, v));
    for (const v of marks) gone.add(v.id);
    const best = [...marks].sort((a, b) => BEST.indexOf(a.grade!) - BEST.indexOf(b.grade!))[0];
    // What came of one of the marks is news of the whole card.
    const came = marks.flatMap((v) => (v.came ? [v.came] : [])).sort((a, b) => b.ts - a.ts)[0];
    whole.set(note.id, { ...note, body: cardWords(note.body), file: best?.file ?? note.file, came });
  }
  return oneWork(entries.filter((e) => !gone.has(e.id)).map((e) => whole.get(e.id) ?? e));
}
