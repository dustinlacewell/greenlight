/**
 * Everything that wakes the director, whoever sent it: one list, and one rule for all of it (docs/formats/inbox.md). A
 * thing leaves the list only when a turn that had it has ended well. Pure: no clock, no disk, no session.
 */
import type { TroubleKind } from '../../../shared/director.ts';

export type From = 'message' | 'page' | 'plan' | 'hour' | 'five' | 'crew';
/** `id` belongs to the thing and never to its wording. */
export interface Wake { id: string; from: From; words: string; at: number }
/** What can wake the director: what it finds in its records, at this time. */
export type Source<Records> = (records: Records, now: number) => Wake[];
export interface Item extends Wake { state: 'waits' | 'handed'; tries: number; notBefore?: number; why?: string }
/**
 * `done`: ids that were dealt with, and when. `failed`: broke too many turns, and was put aside.
 * `pages`: since when the pages are listened to; `watched`: the `watch.json` that was taken in last, by its time.
 * `blind`: nothing says what was told, so the first listing is all taken for told.
 */
export interface Inbox { items: Item[]; done: Record<string, number>; failed: { id: string; why: string; at: number }[]; pages?: { since: number; watched?: number }; blind?: boolean }
/** `until`: when the plan is free again. `lost`: the session is gone, which is no fault of anything. */
export interface Broke { why: string; kind?: TroubleKind; until?: number; lost?: boolean }
export type Happened =
  | { is: 'came'; wakes: Wake[] }
  /** written down before the words are sent */
  | { is: 'handed'; ids: string[] }
  /** the turn that had them ended; `broke`: it did not end well, or the session is gone. `but`: it has not taken these up yet */
  | { is: 'ended'; now: number; broke?: Broke; but?: string[] }
  /** somebody else has told them */
  | { is: 'told'; ids: string[]; now: number }
  /** what waits and is no longer so */
  | { is: 'withdrawn'; ids: string[] }
  /** try at once what waits for a better time */
  | { is: 'hurried' }
  /** their source can no longer produce them */
  | { is: 'forgot'; ids: string[] };

export const EMPTY: Inbox = { items: [], done: {}, failed: [] };
export const SOON = 5 * 60_000;
const LATER = 30 * 60_000, MINUTE = 60_000, MOST_TRIES = 3;

export const known = (inbox: Inbox, id: string): boolean => Object.hasOwn(inbox.done, id) || inbox.items.some((i) => i.id === id) || inbox.failed.some((f) => f.id === id);

function came(inbox: Inbox, wakes: Wake[]): Inbox {
  const fresh = [...new Map(wakes.map((w) => [w.id, w])).values()].filter((w) => !known(inbox, w.id));
  return fresh.length ? { ...inbox, items: [...inbox.items, ...fresh.map((w): Item => ({ ...w, state: 'waits', tries: 0 }))] } : inbox;
}

/** Only a turn that breaks for no known reason counts against the thing: the rest it waits out, as often as it must. */
function broken({ notBefore: _, ...item }: Item, now: number, { why, kind, until, lost }: Broke): Item {
  const waits: Item = { ...item, state: 'waits', why };
  if (lost) return waits;
  if (kind === 'limit') return { ...waits, notBefore: until && until > now ? until + MINUTE : now + LATER };
  if (kind === 'busy') return { ...waits, notBefore: now + SOON };
  if (kind && kind !== 'other') return { ...waits, notBefore: now + LATER };
  return { ...waits, tries: item.tries + 1, notBefore: now + SOON };
}

function ended(before: Inbox, now: number, broke?: Broke, but: string[] = []): Inbox {
  // A turn that ended well shows that the way is open: what waits for a better time need not wait.
  const inbox = broke ? before : hurried(before);
  const had = inbox.items.filter((i) => i.state === 'handed' && !but.includes(i.id));
  if (!had.length) return inbox;
  const rest = inbox.items.filter((i) => !had.includes(i));
  if (!broke) return { ...inbox, items: rest, done: { ...inbox.done, ...Object.fromEntries(had.map((i) => [i.id, now])) } };
  const again = had.map((i) => broken(i, now, broke));
  const over = again.filter((i) => i.tries >= MOST_TRIES);
  return { ...inbox, items: [...again.filter((i) => i.tries < MOST_TRIES), ...rest], failed: [...inbox.failed, ...over.map((i) => ({ id: i.id, why: i.why ?? '', at: now }))] };
}

function told(inbox: Inbox, ids: string[], now: number): Inbox {
  const fresh = new Set(ids.filter((id) => !Object.hasOwn(inbox.done, id) && !inbox.items.some((i) => i.id === id && i.state === 'handed')));
  if (!fresh.size) return inbox;
  return { ...inbox, items: inbox.items.filter((i) => !fresh.has(i.id)), done: { ...inbox.done, ...Object.fromEntries([...fresh].map((id) => [id, now])) } };
}

function withdrawn(inbox: Inbox, ids: string[]): Inbox {
  const items = inbox.items.filter((i) => i.state === 'handed' || !ids.includes(i.id));
  return items.length === inbox.items.length ? inbox : { ...inbox, items };
}

function hurried(inbox: Inbox): Inbox {
  if (!inbox.items.some((i) => i.notBefore !== undefined)) return inbox;
  return { ...inbox, items: inbox.items.map(({ notBefore: _, ...i }) => i) };
}

function forgot(inbox: Inbox, ids: string[]): Inbox {
  const gone = new Set(ids);
  const done = Object.entries(inbox.done).filter(([id]) => !gone.has(id));
  const failed = inbox.failed.filter((f) => !gone.has(f.id));
  if (done.length === Object.keys(inbox.done).length && failed.length === inbox.failed.length) return inbox;
  return { ...inbox, done: Object.fromEntries(done), failed };
}

/** The same list where nothing changed: then nothing is written. */
export function step(inbox: Inbox, h: Happened): Inbox {
  if (h.is === 'came') return came(inbox, h.wakes);
  if (h.is === 'ended') return ended(inbox, h.now, h.broke, h.but);
  if (h.is === 'told') return told(inbox, h.ids, h.now);
  if (h.is === 'withdrawn') return withdrawn(inbox, h.ids);
  if (h.is === 'hurried') return hurried(inbox);
  if (h.is === 'forgot') return forgot(inbox, h.ids);
  const some = inbox.items.some((i) => h.ids.includes(i.id));
  return some ? { ...inbox, items: inbox.items.map((i) => (h.ids.includes(i.id) ? { ...i, state: 'handed' } : i)) } : inbox;
}

/** The patron's own words first, then in the order of coming. */
export const due = (inbox: Inbox, now: number): Item[] => inbox.items.filter((i) => i.state === 'waits' && (i.notBefore ?? 0) <= now)
  .sort((a, b) => Number(b.from === 'message') - Number(a.from === 'message') || a.at - b.at);
