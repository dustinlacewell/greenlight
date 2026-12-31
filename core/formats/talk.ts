/** The room of a piece: how a turn is written, how a page of turns is read, who was called and what was shown (docs/formats/room-talk.md). Pure. */
import { every, pattern } from './patterns.ts';
import { unix } from './text.ts';

export interface Turn { time: string; who: string; words: string }
export const MOST_WORDS = 120;

export const turnText = (t: Turn): string => `**${t.time} ${t.who}:** ${t.words}\n\n`;
/** The turns as the command writes them, one line each. */
export const turns = (page: string): Turn[] => page.split('\n').flatMap((line) => {
  const m = pattern(String.raw`^\*\*(\d\d:\d\d) ([\w-]+):\*\* (.*)$`).exec(line);
  return m ? [{ time: m[1], who: m[2], words: m[3] }] : [];
});

/** The heading a day begins with: "# 2026-12-02". It is nobody's words. */
const DAY = /^# (\d{4})-(\d\d)-(\d\d)\s*$/;

/**
 * A page cut where `headOf` sees another voice begin: the lines before the first one, and each voice with the day it
 * stands under and its lines, of which the first is what stands behind the head.
 */
function cut<H extends { rest: string }>(page: string, headOf: (line: string) => H | undefined) {
  const before: string[] = [];
  const voices: (H & { day?: number[]; lines: string[] })[] = [];
  let day: number[] | undefined;
  for (const line of unix(page).split('\n')) {
    const begins = DAY.exec(line);
    if (begins) { day = begins.slice(1).map(Number); continue; }
    const head = headOf(line);
    if (head) voices.push({ ...head, day, lines: [head.rest] });
    else (voices.at(-1)?.lines ?? before).push(line);
  }
  return { before, voices };
}

/* A page may be written by hand, so it is read more widely than `turns` reads the command's own. */

export interface Voice { who: string; time: string; body: string }

const WRITTEN = /^\*\*(\d{1,2}:\d\d) ([^:*\n]{1,40}):\*\* *(.*)$/;
/** "## who, hh:mm" or "**who, 3.**" */
const HEADED = /^(?:## +([^\n]+)|\*\*([a-zA-Z][\w -]{1,39}), ([^*\n]{1,40})\*\*[ :]*(.*))$/;

function headOf(line: string): { who: string; time: string; rest: string } | undefined {
  const turn = WRITTEN.exec(line);
  if (turn) return { who: turn[2].trim(), time: turn[1], rest: turn[3] };
  const m = HEADED.exec(line);
  if (!m) return;
  const head = m[1] ?? `${m[2]}, ${m[3]}`;
  return { who: head.split(/[,:(]/)[0].replace(/\*/g, '').trim(), time: /\b(\d{1,2}:\d\d)\b/.exec(head)?.[1] ?? '', rest: m[4] ?? '' };
}

/** Everybody on the page, in order, with the hour as far as it is written. Words above the first head are a maker's. */
export function voices(page: string): Voice[] {
  const { before, voices: heard } = cut(page, headOf);
  const from = before.findIndex((line) => line.trim() && !/^(---|#|\w+:)/.test(line));
  const all = from < 0 ? heard : [{ who: 'maker', time: '', lines: before.slice(from) }, ...heard];
  return all.map(({ who, time, lines }) => ({ who, time, body: lines.join('\n').trim() })).filter((v) => v.body);
}

export interface Spoken { ts: number; who: string; text: string }

const TIMED: [RegExp, (m: RegExpExecArray) => { who: string; h: number; min: number; bold?: string }][] = [
  [/^\*\*(\d\d):(\d\d) ([^:*]+):\*\* ?/, (m) => ({ who: m[3], h: +m[1], min: +m[2] })],
  // the bold may go on after the hour: those words were said, too
  [/^\*\*([^*,]+), (\d{1,2}):(\d\d) ([AP])M\.(?:\*\* ?| +([^*\n]+)\*\*)/, (m) => ({ who: m[1], h: (+m[2] % 12) + (m[4] === 'P' ? 12 : 0), min: +m[3], bold: m[5] })],
  [/^## +([^\n,]+), (\d\d):(\d\d)\s*/, (m) => ({ who: m[1], h: +m[2], min: +m[3] })],
];
function timedHeadOf(line: string): { who: string; h: number; min: number; rest: string } | undefined {
  for (const [form, of] of TIMED) {
    const m = form.exec(line);
    if (!m) continue;
    const { bold = '', ...head } = of(m);
    return { ...head, rest: bold + line.slice(m[0].length) };
  }
}

/** The clock of the page and of the disk may be a little apart. */
const GRACE = 10 * 60_000;

/**
 * The turns whose moment can be told. `last`: when the page was last written. A turn has the day of the heading above
 * it. Without one the page names hours only: an hour that lies after the next one was the day before.
 */
export function spoken(page: string, last: number): Spoken[] {
  let after = last;
  const out: Spoken[] = [];
  for (const s of cut(page, timedHeadOf).voices.reverse()) {
    const at = s.day ? new Date(s.day[0], s.day[1] - 1, s.day[2]) : new Date(after);
    at.setHours(s.h, s.min, 0, 0);
    while (!s.day && at.getTime() > after + GRACE) at.setDate(at.getDate() - 1);
    after = at.getTime();
    out.push({ ts: after, who: s.who.trim(), text: s.lines.join('\n').trim() });
  }
  return out.reverse().filter((s) => s.text);
}

/** `light-2` is a second maker of `light`. */
export const tradeOf = (name: string): string => name.replace(/-\d+$/, '');

const CALL = pattern(String.raw`(?:^|[.!?] )((?:[a-z][\w-]*)(?:, [a-z][\w-]*)*): `, 'g');
export const called = (words: string): Set<string> => new Set(every(CALL, words).flatMap((m) => m[1].split(', ')));
/** Does this turn ask something of me? The director's words are for everybody. */
export function speaksTo(me: string, { who, words }: Turn): boolean {
  if (who === me) return false;
  const names = called(words);
  return who === 'director' || ['all', me, tradeOf(me)].some((name) => names.has(name));
}

const SHOWN = pattern(String.raw`[\w./-]+\.(?:png|jpg|jpeg|webp|gif|mp4|webm|mov|mkv|wav|flac|mp3|ogg)\b`, 'g');
/** The newest thing each voice has shown, in the order they first spoke. */
export function shown(page: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const { who, words } of turns(page)) {
    const file = every(SHOWN, words).at(-1)?.[0];
    if (file) out.set(who, file);
  }
  return out;
}

const FILE = /[\w./\\:%-]*\w\.(?:png|jpe?g|webp|gif|mp4|webm|mov|mp3|wav|flac|ogg)\b/gi;
/** Every file a text names, as it is written there: by a path from the top of a disk too. `shown` takes less: what another maker can open. */
export const filesNamed = (text: string): string[] => every(FILE, text).map((m) => m[0]);
