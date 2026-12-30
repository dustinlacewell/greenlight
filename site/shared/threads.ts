/**
 * What was said, as threads: a post, or words of the patron's that stand alone, and all that was said beneath. Made of
 * the feeds and of the patron's own pages (notes, verdicts, what was shown to them). Nothing is kept twice: a thread is
 * put together each time it is asked for. Pure.
 */
import { PATRON } from '../../core/formats/feed.ts';
import { type FeedEvent } from './feed.ts';
import { saidSomething } from './marked.ts';
import { answering, splitSaid } from './said.ts';
import { grouped } from './grouped.ts';
import type { Entry } from './types.ts';
import type { Grade } from '../../core/formats/verdicts.ts';

export const DIRECTOR = 'director';
/** the end of the id of an answer to words from their own pages */
export const ANSWER = ':answer';

export interface Said {
  id: string;
  who: string;
  ts: number;
  /** the hour is not known: the day alone, or for an answer nothing at all */
  about?: 'day' | 'none';
  words: string;
  /** what the site wrote before their words: "Picked option 2 of 3" */
  head?: string;
  /** the second of the film */
  second?: number;
  /** the picture they drew on */
  marked?: string;
  pictures?: string[];
  grade?: Grade;
  /** what it answers, in the same thread */
  to?: string;
  /** who said that this changed their work */
  took?: string[];
  /** it only says that the film was shown to the patron */
  showing?: boolean;
  /** a word of the patron's from their own pages, and an answer to it: what one says to it goes there too */
  entry?: Entry;
}

export interface Thread {
  id: string;
  links: string[];
  file?: string;
  /** what kind of post it is */
  kind?: string;
  first: Said;
  /** in the order they are read: what answers a comment stands behind it */
  rest: Said[];
  /** the post of a feed that a comment goes under; else words go to the patron's notes */
  post?: string;
}

const PLAIN_DAY = 10;

/**
 * Names that stay. The id of an entry counts its place on the page, and that moves when a new one comes on top; read
 * marks, addresses and half-written replies hold on to these for good.
 */
function namesOf(entries: Entry[]): Map<Entry, string> {
  const often = new Map<string, number>();
  return new Map(entries.map((e) => {
    const name = [e.id.split(':')[0], e.when.replace(' ', 'T'), ...(e.note ? [] : [e.file ?? e.title ?? ''])].join(':');
    const n = (often.get(name) ?? 0) + 1;
    often.set(name, n);
    return [e, n > 1 ? `${name}:${n}` : name];
  }));
}

const ownWords = (e: Entry, id: string): Said => {
  const { head, said } = splitSaid(e.body);
  return {
    id, who: PATRON, ts: e.ts, words: said, entry: e, ...(e.when.length === PLAIN_DAY ? { about: 'day' as const } : {}),
    ...(head && !answering(e.body) ? { head: head.replace(/[:.]?\s*$/, '') } : {}), ...(e.note?.second === undefined ? {} : { second: e.note.second }),
    ...(e.note?.marked ? { marked: e.note.marked } : {}), ...(e.pictures ? { pictures: e.pictures } : {}), ...(e.grade ? { grade: e.grade } : {}),
  };
};

/** What came of a word of theirs: the director's answer. */
function answerOf(e: Entry, id: string): Said[] {
  const words = e.came?.words ?? (e.note?.done ? e.note.answer || 'Done.' : undefined);
  if (words === undefined) return [];
  const at = e.came?.ts || e.note?.answered;
  return [{ id: id + ANSWER, who: DIRECTOR, ts: at || e.ts, words, to: id, entry: e, ...(at ? {} : { about: 'none' as const }) }];
}

const commentOf = (e: FeedEvent, took: Map<string, string[]>): Said => ({
  id: e.id, who: e.who, ts: e.ts, words: e.words, ...(e.to ? { to: e.to } : {}), ...(e.at === undefined ? {} : { second: e.at }),
  ...(e.pictures ? { pictures: e.pictures } : {}), ...(took.has(e.id) ? { took: took.get(e.id)! } : {}),
});

/** By the hour, and each answer behind what it answers. */
export function inOrder(rest: Said[]): Said[] {
  const here = new Set(rest.map((s) => s.id));
  const under = grouped([...rest].sort((a, b) => a.ts - b.ts), (s) => (s.to && here.has(s.to) ? s.to : ''));
  const seen = new Set<string>();
  const walk = (id: string): Said[] => (under.get(id) ?? []).flatMap((s) => {
    if (seen.has(s.id)) return [];
    seen.add(s.id);
    return [s, ...walk(s.id)];
  });
  return walk('');
}

/** All threads of the film, the newest post first. */
export function threadsOf(entries: Entry[], feed: FeedEvent[]): Thread[] {
  const took = new Map<string, string[]>();
  for (const e of feed) if (e.what === 'took' && e.of) took.set(e.of, [...new Set([...(took.get(e.of) ?? []), e.who])]);
  const out: Thread[] = [];
  const byFile = new Map<string, Thread>();
  const put = (t: Thread) => {
    out.push(t);
    // The newest post of a file has its talk.
    if (t.file) byFile.set(t.file, t);
    return t;
  };

  const posts = new Map(feed.filter((e) => e.what === 'post').map((e) => [e.id, put({
    id: e.id, links: e.links, file: e.file, kind: e.kind, first: commentOf(e, took), rest: [], post: e.id })]));
  for (const e of feed) if (e.what === 'comment') posts.get(e.of ?? '')?.rest.push(commentOf(e, took));

  const old = [...entries].sort((a, b) => a.ts - b.ts);
  const names = namesOf(old.filter((e) => e.kind === 'shown' || e.kind === 'patron'));
  for (const e of old) {
    if (e.kind !== 'shown' || !e.file) continue;
    const said: Said = { id: names.get(e)!, who: DIRECTOR, ts: e.ts, words: e.body, showing: true };
    const there = byFile.get(e.file);
    if (there) there.rest.push(said);
    else put({ id: said.id, links: e.links, file: e.file, first: said, rest: [] });
  }

  /** where each word of theirs stands, by the minute it was written */
  const written = new Map<string, { thread: Thread; e: Entry }[]>();
  for (const e of old) {
    if (e.kind !== 'patron' || !saidSomething(e)) continue;
    const said = ownWords(e, names.get(e)!);
    const reply = answering(e.body);
    const earlier = reply && written.get(reply.when);
    const to = earlier && (earlier.find((w) => reply.begins && [splitSaid(w.e.body).said, w.e.came?.words, w.e.note?.answer].some((x) => x && quoted(x) === reply.begins)) ?? earlier[0]);
    const file = e.note?.file ?? e.file;
    let thread = to ? to.thread : file ? byFile.get(file) : undefined;
    // A verdict with a day and no hour stands after what was shown of that file on that day, not at midnight before it.
    const day = said.about === 'day' ? old.find((s) => s.kind === 'shown' && s.file === e.file && s.when.startsWith(e.when)) : undefined;
    if (day) said.ts = Math.max(said.ts, day.ts + 1);
    if (to) said.to = answerOf(to.e, names.get(to.e)!)[0]?.id ?? names.get(to.e);
    if (thread) thread.rest.push(said);
    else thread = put({ id: said.id, links: e.links, file: file ?? e.note?.files?.[0], first: said, rest: [] });
    thread.rest.push(...answerOf(e, said.id).map((a) => ({ ...a, ts: Math.max(a.ts, said.ts) })));
    written.set(e.when, [...(written.get(e.when) ?? []), { thread, e }]);
  }
  for (const t of out) t.rest = inOrder(t.rest);
  return out.sort((a, b) => b.first.ts - a.first.ts);
}

/** The beginning of what one answers, as it stands in the line. */
export function quoted(words: string): string {
  const flat = words.replace(/["{}|]/g, "'").replace(/ -> /g, ' ').replace(/\s+/g, ' ').trim();
  return flat.length <= 60 ? flat : `${flat.slice(0, 57).replace(/\s\S*$/, '')}...`;
}

export const saidIn = (t: Thread): Said[] => [t.first, ...t.rest];
/** The thread a word stands in. */
export const threadWith = (threads: Thread[], said: string): Thread | undefined => threads.find((t) => saidIn(t).some((s) => s.id === said));
/** What a word answers: what it names, or the post itself. */
export const answered = (t: Thread, s: Said): Said | undefined => (s === t.first ? undefined : t.rest.find((x) => x.id === s.to) ?? t.first);
