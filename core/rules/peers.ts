/** What goes on a shelf, and what of a peer's shelf is news (docs/formats/peers.md). Pure. */
import type { Folders } from '../formats/folders.ts';
import type { Laid } from '../formats/kits.ts';
import type { Better, Shelf } from '../formats/shelf.ts';
import { byPath, strip } from '../formats/text.ts';
import { thingOf, type Entry } from './changelog.ts';
import { staysBehind } from './kits.ts';

type Homes = Pick<Folders, 'stock' | 'masters' | 'departments'>;

/** The words by which every production calls these two folders. */
const WORDS = { stock: 'stock', departments: 'departments', masters: 'masters' };
/** The thing a file on a shelf belongs to: a part of the stock, or the page itself. */
export const thingAt = (place: string): string => thingOf(place, WORDS);
export const within = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

/** A path of ours as a shelf names it; nothing for what can lie on none. */
export function placeOf(path: string, { stock, departments }: Homes): string | undefined {
  if (within(path, stock)) return `stock${path.slice(stock.length)}`;
  return within(path, departments) ? `departments${path.slice(departments.length)}` : undefined;
}
/** The way back. */
export function pathOf(place: string, { stock, departments }: Homes): string {
  return within(place, 'stock') ? stock + place.slice('stock'.length) : departments + place.slice('departments'.length);
}

/** `stays` of a card: `all of it`, or files and folders with commas. `path`: from the folder of the card. */
export function keptByCard(stays: string, path: string): boolean {
  const named = stays.toLowerCase().split(',').map((one) => strip(one).replace(/[`"']/g, '').replaceAll('\\', '/').replace(/^\.\/|[./]+$/g, '')).filter(Boolean);
  return named.includes('all of it') || staysBehind(path.toLowerCase(), named);
}

/** What of an entry goes along: only things on the shelf, no job, and no sentence that would be held back. */
export function shared(entry: Entry, homes: Homes, onShelf: ReadonlySet<string>, tells: (words: string) => boolean): Better[] {
  const places = entry.things.flatMap((path) => {
    const place = placeOf(path, homes);
    return place && onShelf.has(place) ? [{ path, place }] : [];
  });
  if (!places.length) return [];
  const won = places.filter(({ path }) => entry.won[path] && !tells(entry.won[path])).map(({ path, place }) => [place, entry.won[path]]);
  return [{ at: entry.at, learned: tells(entry.learned) ? '' : entry.learned, things: places.map((one) => one.place), won: Object.fromEntries(won) }];
}

export const thingsOn = (shelf: Shelf): string[] => [...new Set(shelf.files.map((file) => thingAt(file.path)))].sort(byPath);

/** Each thing with the marks of its files. */
function marked(shelf: Shelf): Map<string, string> {
  const files = new Map<string, string[]>();
  for (const { path, mark } of shelf.files) files.set(thingAt(path), [...files.get(thingAt(path)) ?? [], `${path} ${mark}`]);
  return new Map([...files].map(([thing, marks]) => [thing, marks.sort().join('\n')]));
}

export interface Since { fresh: string[]; changed: string[]; gone: string[]; entries: Better[] }
/** What is different on a shelf since somebody last looked at it. */
export function since(before: Shelf, now: Shelf): Since {
  const [then, today] = [marked(before), marked(now)];
  const told = new Set(before.changelog.map((entry) => JSON.stringify(entry)));
  return {
    fresh: [...today.keys()].filter((thing) => !then.has(thing)).sort(byPath),
    changed: [...today].filter(([thing, marks]) => then.has(thing) && then.get(thing) !== marks).map(([thing]) => thing).sort(byPath),
    gone: [...then.keys()].filter((thing) => !today.has(thing)).sort(byPath),
    entries: now.changelog.filter((entry) => !told.has(JSON.stringify(entry))),
  };
}

/** The things we took of which the peer has another version by now. */
export function newerThere(shelf: Shelf, laid: Laid): Set<string> {
  const taken = new Set(Object.keys(laid.files).map(thingAt));
  return new Set(shelf.files.filter(({ path, mark }) => taken.has(thingAt(path)) && laid.files[path] !== mark).map((file) => thingAt(file.path)));
}

/** What the peer made better in things we took, since we took them. It is no news any more once we have it. */
export function newsOf(shelf: Shelf, laid: Laid): Better[] {
  const newer = newerThere(shelf, laid);
  return shelf.changelog.flatMap((entry) => {
    const things = entry.things.filter((thing) => newer.has(thing) && entry.at >= (laid.taken?.[thing] ?? ''));
    return things.length ? [{ ...entry, things }] : [];
  });
}
