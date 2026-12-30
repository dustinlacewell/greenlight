/**
 * What the bell tells the patron: events in, rows out. It rings for an answer to them, for a comment in a thread they
 * spoke in, for their name, for a message of the director's, and for a film that newly waits in Judge; never for what makers say among themselves. Pure.
 */
import { PATRON } from '../../core/formats/feed.ts';
import { grouped } from './grouped.ts';
import { ANSWER, answered, DIRECTOR, saidIn, type Said, type Thread } from './threads.ts';
import type { Waiting } from './types.ts';

/** `since`: all from before is read. `read`: the name of what was read since, and when that happened. */
export interface ReadMarks { since: number; read: Record<string, number> }
export interface ReadRequest { read: { key: string; ts: number }[] }

/** One message of the director's on their page. `turn`: how often the patron had written before it. `asks`: it wants a yes or a no. */
export interface DirectorLine { id: string; ts: number; words: string; turn: number; asks?: boolean }

export type Ring = 'answer' | 'name' | 'comment' | 'waits' | 'message' | 'asks';
export interface Notice {
  /** the newest of what it tells */
  key: string;
  ring: Ring;
  ts: number;
  /** its hour is not known */
  timeless?: boolean;
  /** the newest first; none for what waits */
  who: string[];
  /** as many as were folded into it */
  count: number;
  /** all that is read when it is pressed */
  tells: { key: string; ts: number }[];
  words: string;
  links: string[];
  file?: string;
  second?: number;
  /** where it leads: the thread and the very comment */
  thread?: string;
  said?: string;
  /** the thread began with words of the patron's own */
  own?: boolean;
  unread: boolean;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "@patron", or the name the settings give them. */
export function callsThem(words: string, name: string): boolean {
  const names = [PATRON, name, name.replace(/^the /i, '')].filter(Boolean).map(escape);
  return new RegExp(`(^|[^\\w@])@(?:${names.join('|')})(?![\\w-])`, 'i').test(words);
}

/** Why it rings, or nothing. `spoke`: they had said something in this thread before it. */
export function ringOf(said: Said, thread: Thread, name: string, spoke: boolean): Ring | undefined {
  if (said.who === PATRON || said.showing) return undefined;
  if (answered(thread, said)?.who === PATRON) return 'answer';
  if (callsThem(said.words, name)) return 'name';
  return spoke && said !== thread.first ? 'comment' : undefined;
}

/** `name`: what the settings call the patron. */
export interface Told { threads: Thread[]; waiting: Waiting[]; director: DirectorLine[]; name: string; marks: ReadMarks }

type One = Omit<Notice, 'unread' | 'count' | 'tells'>;

function ofThread(t: Thread, name: string): One[] {
  const theirs = Math.min(...saidIn(t).filter((s) => s.who === PATRON).map((s) => s.ts), Infinity);
  return saidIn(t).flatMap((s): One[] => {
    const ring = ringOf(s, t, name, theirs <= s.ts);
    return ring ? [{
      key: s.id, ring, ts: s.ts, ...(s.about === 'none' ? { timeless: true } : {}), who: [s.who], words: s.words, links: t.links, file: t.file,
      second: s.second ?? answered(t, s)?.second, thread: t.id, said: s.id, ...(t.first.who === PATRON ? { own: true } : {}),
    }] : [];
  });
}

const ofWaiting = (w: Waiting): One[] => (w.type === 'concept' || !w.ts ? [] : [{
  key: `waits:${w.type}:${w.type === 'choice' ? w.thing : w.file}:${w.ts}`, ring: 'waits', ts: w.ts, who: [], words: w.detail, links: w.thing ? [w.thing] : [], file: w.file }]);

/** What stands between two words of the patron's is one row, and it leads to the first of it. */
const ofDirector = (m: DirectorLine): One => ({ key: m.id, ring: m.asks ? 'asks' : 'message', ts: m.ts, who: [DIRECTOR], words: m.words, links: [], thread: `director:${m.turn}`, said: m.id });

/** Several of one kind on one thing are one row; what is read never folds with what is not. */
function folded(rows: (One & { unread: boolean })[]): Notice[] {
  const place = (n: One & { unread: boolean }) => `${n.ring}|${n.unread}|${n.thread ?? n.links.join()}`;
  return [...grouped(rows, place).values()].map((same) => {
    const newest = same.reduce((a, b) => (b.ts >= a.ts ? b : a));
    const who = [newest, ...same].flatMap((n) => n.who);
    return { ...newest, ...(newest.ring === 'message' ? { said: same[0].said } : {}), who: [...new Set(who)], count: same.length, tells: same.map(({ key, ts }) => ({ key, ts })) };
  });
}

export function noticesOf({ threads, waiting, director, name, marks }: Told): Notice[] {
  const all = [...threads.flatMap((t) => ofThread(t, name)), ...waiting.flatMap(ofWaiting), ...director.map(ofDirector)];
  return folded(all.map((n) => ({ ...n, unread: isUnread(n, marks) }))).sort((a, b) => b.ts - a.ts);
}

/** An answer whose hour nobody knows cannot be older than what was read: only its own mark says that it was. */
const isUnread = ({ key, ts, timeless }: One, { since, read }: ReadMarks): boolean => !(key in read) && (!!timeless || ts > since);

export const unreadIn = (rows: Notice[]): number => rows.filter((n) => n.unread).length;

const MOST = 2000;
/** The marks of the first day: all that stands there is read. */
export const firstMarks = (threads: Thread[], now: number): ReadMarks =>
  ({ since: now, read: Object.fromEntries(threads.flatMap(saidIn).filter((s) => s.about === 'none').map((s) => [s.id, s.ts])) });

/** The marks with these read too. The oldest are let go when they are many: then all from before them counts as read. Those of answers stay: an answer may have no hour. */
export function marked(old: ReadMarks, now: ReadRequest['read']): ReadMarks {
  const all = Object.entries({ ...old.read, ...Object.fromEntries(now.map((r) => [r.key, r.ts])) });
  const answers = all.filter(([key]) => key.endsWith(ANSWER));
  const timed = all.filter(([key, ts]) => !key.endsWith(ANSWER) && ts > old.since).sort((a, b) => a[1] - b[1]);
  const gone = timed.slice(0, Math.max(0, timed.length - MOST));
  return { since: gone.at(-1)?.[1] ?? old.since, read: Object.fromEntries([...answers, ...timed.slice(gone.length)]) };
}
