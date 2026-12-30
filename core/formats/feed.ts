/** What happened on a piece: one line of `room/feed.jsonl` is a post of a maker, a comment, or "this changed my work" (docs/formats/feed.md). Pure. */
import { isGroup, jsonOf, jsonText } from './json.ts';

/** Whose words a comment of the patron's are, in every feed, whatever the settings call them. */
export const PATRON = 'patron';
export const KINDS: Record<string, string> = { previz: 'a previz', test: 'a test', study: 'a study', question: 'a question', take: 'a take' };

export interface Event {
  /** rope-light-3: the third thing rope-light did in any feed */
  id: string;
  /** 2027-03-02T14:03:05 */
  when: string;
  who: string;
  what: 'post' | 'comment' | 'took';
  words: string;
  /** a comment: the post it stands under; `took`: the comment that was taken up */
  of?: string;
  /** the comment it answers */
  to?: string;
  /** of a post, one of KINDS */
  kind?: string;
  file?: string;
  /** the second of the film */
  at?: number;
  pictures?: string[];
  /** of a post: the departments it touches, and what it asks of them; older posts have neither */
  touches?: string[];
  asks?: string;
}
/** An event with the place whose feed it stands in. */
export interface Placed extends Event { place: string }

const WHAT = ['post', 'comment', 'took'];
const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const texts = (v: unknown): string[] | undefined => {
  const held = Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : [];
  return held.length ? held : undefined;
};

/** A line that is broken, or of a kind it doesn't know, is passed over: it must not hide the others. */
export const events = (page: string): Event[] => page.split('\n').flatMap((line) => {
  const e = line.trim() ? jsonOf(line) : undefined;
  if (!isGroup(e)) return [];
  const [id, who, when] = [text(e.id), text(e.who), text(e.when)];
  if (!id || !who || !when || Number.isNaN(Date.parse(when)) || !WHAT.includes(e.what as string)) return [];
  const more = { of: text(e.of), to: text(e.to), kind: text(e.kind), file: text(e.file), at: Number.isFinite(e.at) ? e.at as number : undefined, pictures: texts(e.pictures), touches: texts(e.touches), asks: text(e.asks) };
  return [{ id, when, who, what: e.what as Event['what'], words: text(e.words) ?? '', ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) }];
});

const ORDER = ['id', 'when', 'who', 'what', 'of', 'to', 'kind', 'file', 'at', 'words', 'pictures', 'touches', 'asks'] as const;
/** What is empty is not written. */
export const eventLine = (e: Event): string => jsonText(new Map(ORDER.flatMap((name) => {
  const v = e[name];
  return v === undefined || v === '' || (Array.isArray(v) && !v.length) ? [] : [[name, v] as const];
})));

/** The next free name of one who writes: "sound-2-4" after "sound-2-3". */
export function nextId(ids: readonly string[], who: string): string {
  const taken = ids.filter((id) => id.startsWith(`${who}-`)).map((id) => id.slice(who.length + 1)).filter((n) => /^\d+$/.test(n)).map(Number);
  return `${who}-${Math.max(0, ...taken) + 1}`;
}
