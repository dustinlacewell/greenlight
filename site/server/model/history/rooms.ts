/** The talk of a room as the history tells it: the stretches it falls into, and the line each is known by. Pure. */
import { areaPart } from '../../../shared/folders.ts';
import { dayOf, hourOf } from '../../../shared/history.ts';
import type { Spoken } from '../../../../core/formats/talk.ts';

const MINUTE = 60_000;
const SILENCE = 12 * MINUTE;
const LONGEST = 60 * MINUTE;
/** What was said without a long silence is one stretch. It is no longer than an hour and ends with its day, so that a long night can be read. */
export function stretches(all: Spoken[]): Spoken[][] {
  const out: Spoken[][] = [];
  for (const s of all) {
    const now = out[out.length - 1];
    if (now && s.ts - now[now.length - 1].ts < SILENCE && s.ts - now[0].ts < LONGEST && dayOf(s.ts) === dayOf(now[0].ts)) now.push(s);
    else out.push([s]);
  }
  return out;
}

/** "all, camera and motion: the hall ..." begins with whom it is said to. */
const TO = /^(?:to )?(?:(?:the )?[\w-]+(?: and [\w-]+)*,? ?){1,8}:\s+/i;
export const withoutNames = (text: string, names: Set<string>): string => {
  // Asked first: on a long message without such a beginning TO tries every way to cut its words, for seconds a day.
  const m = /^[\w\-, ]*:\s/.test(text) ? TO.exec(text) : null;
  const said = m && m[0].toLowerCase().split(/[^\w-]+/).filter((w) => w && !['and', 'to', 'the', 'all', 'everybody', 'everyone'].includes(w));
  return m && said!.every((w) => names.has(w)) ? text.slice(m[0].length) : text;
};

const LONG = 170;
export function sentence(text: string, most = LONG): string {
  const flat = text.replace(/[*`#]/g, '').replace(/\s+/g, ' ').trim();
  const parts = flat.split(/(?<=[.!?])\s+/);
  let out = parts.shift() ?? '';
  while (out.length < 40 && parts.length) out += ` ${parts.shift()}`;
  return out.length > most ? `${out.slice(0, most).replace(/[\s,;:]+\S*$/, '')} …` : out;
}

/** The line a stretch is known by: the director's, who speaks to all; else the first that says something. */
export function firstLine(some: Spoken[], names: Set<string>): string {
  const lead = some.find((s) => /^director$/i.test(s.who)) ?? some.find((s) => s.text.split(/\s+/).length >= 8) ?? some[0];
  return sentence(withoutNames(lead.text, names));
}

/** The folder a talk page is about, and the row of one stretch of it. */
export const roomOf = (path: string): string => areaPart(path).replace(/(\/room)?\/talk\.md$/, '');
export const roomKey = (path: string, some: Spoken[]): string => `room:${roomOf(path)}@${hourOf(some[0].ts)}`;
