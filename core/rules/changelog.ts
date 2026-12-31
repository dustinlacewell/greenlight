/** What got better, and whom it concerns (docs/formats/changelog.md). An entry is a hand-in read once more: nobody writes it a second time. Pure. */
import type { Folders } from '../formats/folders.ts';
import type { HandIn } from '../formats/hand-ins.ts';
import { escaped } from '../formats/text.ts';
import { partsNamed } from './materials.ts';

type Homes = Pick<Folders, 'stock' | 'masters' | 'departments'>;

/** `things`: what it made better or new, by the name others use it under. `won`: what is new in one of them, in the maker's words. */
export interface Entry { job: string; at: string; learned: string; things: string[]; won: Record<string, string> }

/** A part of the stock is one thing, however many files it has. Everything else is its page. */
export function thingOf(path: string, { stock }: Homes): string {
  const [kind, name] = path.startsWith(`${stock}/`) ? path.slice(stock.length + 1).split('/') : [];
  return name ? `${stock}/${kind}/${name}` : path;
}

/** Newest first. One that changed nothing is no news. */
export const changelog = (handIns: readonly HandIn[], homes: Homes): Entry[] => handIns.map((h) => ({
  job: h.job, at: h.at, learned: h.learned,
  things: [...new Set([...h.changed, ...(h.won ?? [])].map(({ path }) => thingOf(path, homes)))],
  won: Object.fromEntries((h.won ?? []).map(({ what, path }) => [thingOf(path, homes), what])),
})).filter((e) => e.things.length).reverse();

/** Every thing that a program calls or a page cites: parts of the stock, masters, and pages of the departments. */
export function thingsNamed(text: string, { stock, masters, departments }: Homes): string[] {
  const last = (path: string): string => escaped(path.slice(path.lastIndexOf('/') + 1));
  const pages = (home: string): string[] =>
    [...text.matchAll(new RegExp(`(?<![\\w-])${last(home)}/((?:[\\w-]+/)*[\\w-]+\\.(?:md|py))\\b`, 'g'))].map((m) => `${home}/${m[1]}`);
  return [...new Set([...partsNamed(text, last(stock)).map((part) => `${stock}/${part}`), ...pages(masters), ...pages(departments)])];
}

/** The one rule for all news: an entry reaches whoever uses or cites a thing it names. */
export const reaches = (entry: Entry, uses: ReadonlySet<string>): boolean => entry.things.some((thing) => uses.has(thing));
