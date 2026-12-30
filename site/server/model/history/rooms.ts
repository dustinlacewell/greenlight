/** The talk of a room: who said what at which moment, and the stretches it falls into. Pure. */
import { areaPart } from '../../../shared/folders.ts';
import { dayOf, hourOf } from '../../../shared/history.ts';
import { unix } from '../../../../core/formats/text.ts';

export interface Spoken { ts: number; who: string; text: string }

const HEADS: [RegExp, (m: RegExpExecArray) => { who: string; h: number; min: number }][] = [
  [/^\*\*(\d\d):(\d\d) ([^:*]+):\*\* ?/, (m) => ({ who: m[3], h: +m[1], min: +m[2] })],
  [/^\*\*([^*,]+), (\d{1,2}):(\d\d) ([AP])M\.\*\* ?/, (m) => ({ who: m[1], h: (+m[2] % 12) + (m[4] === 'P' ? 12 : 0), min: +m[3] })],
  [/^## +([^\n,]+), (\d\d):(\d\d)\s*/, (m) => ({ who: m[1], h: +m[2], min: +m[3] })],
];

const MINUTE = 60_000;
/** The clock of the page and of the disk may be a little apart. */
const GRACE = 10 * MINUTE;

/** The heading a day begins with: "# 2026-12-02". */
export const DAY_HEAD = /^# (\d{4})-(\d\d)-(\d\d)\s*$/;

/**
 * `last`: when the page was last written. A turn has the day of the heading above it. Without one the page names hours
 * only: an hour that lies after the next one was the day before.
 */
export function spoken(text: string, last: number): Spoken[] {
  const said: { who: string; h: number; min: number; text: string; day?: number[] }[] = [];
  let day: number[] | undefined;
  for (const line of unix(text).split('\n')) {
    const begins = DAY_HEAD.exec(line);
    if (begins) { day = begins.slice(1).map(Number); continue; }
    const head = HEADS.flatMap(([form, of]) => { const m = form.exec(line); return m ? [{ ...of(m), text: line.slice(m[0].length) }] : []; })[0];
    if (head) said.push({ ...head, who: head.who.trim(), day });
    else if (said.length) said[said.length - 1].text += `\n${line}`;
  }
  let after = last;
  const out: Spoken[] = [];
  for (const s of said.reverse()) {
    const at = s.day ? new Date(s.day[0], s.day[1] - 1, s.day[2]) : new Date(after);
    at.setHours(s.h, s.min, 0, 0);
    while (!s.day && at.getTime() > after + GRACE) at.setDate(at.getDate() - 1);
    after = at.getTime();
    out.push({ ts: after, who: s.who, text: s.text.trim() });
  }
  return out.reverse().filter((s) => s.text);
}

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
