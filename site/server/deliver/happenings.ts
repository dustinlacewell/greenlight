/** What went on in a room behind a point: the turns of its talk, and what was written beneath the posts of its feed. A post itself stands in the talk already. Pure. */
import { events as feedEvents, PATRON } from '../../../core/formats/feed.ts';
import type { Marks } from '../../../core/formats/deliverable.ts';
import { called, turns } from '../../../core/formats/talk.ts';

/** `end`: the byte of the talk or the feed it ends at. */
export interface Happening { who: string; time: string; words: string; end: Partial<Marks>; /** of a comment: the post it stands beneath */ of?: string }
/** The two pages, whole. */
export interface Pages { talk: Buffer; feed: Buffer }
export interface Me { department: string; job: string }

/** The whole lines behind a byte, each with the byte it ends at. Half a line is still being written. */
function linesBehind(page: Buffer, from: number): { line: string; end: number }[] {
  const out: { line: string; end: number }[] = [];
  for (let start = Math.min(from, page.length), end; (end = page.indexOf(10, start)) >= 0; start = end + 1) {
    out.push({ line: page.subarray(start, end).toString('utf8').replace(/\r$/, ''), end: end + 1 });
  }
  return out;
}

export function happened({ talk, feed }: Pages, from: Marks): { all: Happening[]; to: Marks } {
  const [said, beneath] = [linesBehind(talk, from.talk), linesBehind(feed, from.feed)];
  return {
    all: [
      ...said.flatMap(({ line, end }): Happening[] => turns(line).map((t) => ({ ...t, end: { talk: end } }))),
      ...beneath.flatMap(({ line, end }): Happening[] => feedEvents(line).filter((e) => e.what === 'comment')
        .map((e) => ({ who: e.who, time: e.when.slice(11, 16), words: e.words, end: { feed: end }, ...(e.of ? { of: e.of } : {}) }))),
    ],
    to: { talk: said.at(-1)?.end ?? Math.min(from.talk, talk.length), feed: beneath.at(-1)?.end ?? Math.min(from.feed, feed.length) },
  };
}

export const leads = (h: Pick<Happening, 'who'>): boolean => h.who === 'director' || h.who === PATRON;
export const isOwn = (h: Happening, me: Me): boolean => h.who === me.department || h.who === me.job;

const literal = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** As one calls somebody across a room: `@name` anywhere, `name:` or `name, name:`, or the bare name at the beginning of a sentence. */
export function names(words: string, wanted: string[]): boolean {
  const heard = called(words);
  if (wanted.some((name) => heard.has(name))) return true;
  const any = wanted.map(literal).join('|');
  return new RegExp(`@(?:${any})(?![\\w-])|(?:^|[.!?]["”')]* +)(?:hey,? |ok,? )?(?:${any})(?![\\w-])`, 'i').test(words);
}
export const callsMe = (h: Happening, me: Me): boolean => names(h.words, [me.department, me.job]);
