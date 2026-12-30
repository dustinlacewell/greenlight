/** One line of a piece's feed: a post of a maker, a comment, or "this changed my work" (docs/formats/feed.md). Pure. */

/** Whose words a comment of the patron's are, in every feed, whatever the settings call them. */
export const PATRON = 'patron';

export interface FeedEvent {
  id: string;
  ts: number;
  who: string;
  what: 'post' | 'comment' | 'took';
  words: string;
  /** of a post */
  kind?: string;
  file?: string;
  /** of a post: the departments it touches, and what it asks of them; older posts have neither */
  touches?: string[];
  asks?: string;
  /** the post a comment stands under; the comment that was taken up */
  of?: string;
  /** the comment it answers */
  to?: string;
  /** the second of the film */
  at?: number;
  pictures?: string[];
  /** the things of the film it belongs to */
  links: string[];
}

/** What the patron writes under a post. `pictures`: the ids of those that go with it. */
export interface CommentRequest { of: string; to?: string; at?: number; words: string; pictures?: string[] }

const WHAT = ['post', 'comment', 'took'];
const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** A line that is broken, or of a kind it doesn't know, is passed over. */
function one(line: string, links: string[]): FeedEvent[] {
  let e: Record<string, unknown>;
  try { e = JSON.parse(line); } catch { return []; }
  const [id, who, when] = [text(e?.id), text(e?.who), text(e?.when)];
  const ts = Date.parse(when ?? '');
  if (!id || !who || !Number.isFinite(ts) || !WHAT.includes(e.what as string)) return [];
  const texts = (v: unknown) => (Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : []);
  const [pictures, touches] = [texts(e.pictures), texts(e.touches)];
  const more = { kind: text(e.kind), file: text(e.file), of: text(e.of), to: text(e.to), at: Number.isFinite(e.at) ? e.at as number : undefined, pictures: pictures.length ? pictures : undefined,
    touches: touches.length ? touches : undefined, asks: text(e.asks) };
  return [{ id, ts, who, what: e.what as FeedEvent['what'], words: text(e.words) ?? '', links, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) }];
}

export const parseFeed = (page: string, links: string[]): FeedEvent[] => page.split('\n').flatMap((line) => (line.trim() ? one(line, links) : []));

/** The next free name of one who writes: "sound-2-4" after "sound-2-3". */
export function nextId(ids: string[], who: string): string {
  const taken = ids.filter((id) => id.startsWith(`${who}-`)).map((id) => id.slice(who.length + 1)).filter((n) => /^\d+$/.test(n)).map(Number);
  return `${who}-${Math.max(0, ...taken) + 1}`;
}
