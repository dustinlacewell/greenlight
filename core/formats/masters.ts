/** Masters: one standing version of each thing a film shows more than once, and what a looker saw of them in a piece (docs/formats/masters.md). Pure. */
import { every, pattern } from './patterns.ts';
import { strip, stripOf } from './text.ts';

/** `must`: by its number, what has to be there. */
export interface Master { name: string; places: string[]; program: string; picture: string; must: Map<string, string>; text: string }
export type Word = 'yes' | 'weak' | 'no';
/** What is known of one piece. The keys of `seen` and `without` are `boat 1`. */
export interface Checked { file: string; shows: string[]; none?: string; seen: Record<string, { word: Word; saw: string }>; without: Record<string, string> }

const HEADING = '\n## Must be there';
const EVERYWHERE = 'film';

/** Nothing: a page that lists nothing is no master. */
export function masterOf(name: string, text: string): Master | undefined {
  if (!text.includes(HEADING)) return undefined;
  const label = (key: string) => stripOf(strip(new RegExp(`^${key}: *([^\\n]+)$`, 'm').exec(text)?.[1] ?? ''), '`');
  const listed = text.split(HEADING)[1].split('\n## ')[0];
  const must = new Map(every(/^(\d+)\. ([^\n]+)$/gm, listed).map((m) => [m[1], m[2]]));
  return { name, places: label('places').split(/[ ,]+/).filter(Boolean), program: label('program'), picture: label('picture'), must, text };
}
/** `where` is an area, a piece, or a folder below one. */
export function standsIn({ places }: Master, where: string): boolean {
  const parts = where.split('/');
  return [EVERYWHERE, ...parts.map((_, k) => parts.slice(0, k + 1).join('/'))].some((place) => places.includes(place));
}

/** The empty record of one piece: which masters it shows, or why it shows none. */
export const unchecked = (file: string, shows: string[], none = ''): Checked => ({ file, shows, ...(none ? { none } : {}), seen: {}, without: {} });

const ANSWER = pattern(String.raw`^[^\w]*([\w-]+) (\d+)[^\w]+(yes|weak|no)\b[\s|:.,-]*(.*)$`, 'gmi');
/** What the looker said, one line for each: NAME NUMBER yes | what it saw. */
export const lookerSays = (text: string): Checked['seen'] =>
  Object.fromEntries(every(ANSWER, text).map(([, name, n, word, saw]) => [`${name.toLowerCase()} ${n}`, { word: word.toLowerCase() as Word, saw: strip(saw) }]));
