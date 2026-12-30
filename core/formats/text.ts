/**
 * Plain text as every page is read. What counts as a blank or as a letter is the same in every language, and is said here
 * once: JavaScript's own `\s` and `\w` know another set of blanks, and only the letters of English.
 */

/** Every blank there is, for the inside of `[ ]`. */
export const BLANK = '\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
/** Letters, digits and `_` of any language, for the inside of `[ ]`. A form that uses it needs the flag `u`. */
export const LETTER = '\\p{L}\\p{N}_';
/** The place between a word and what is none, in any language; needs `u`, too. */
export const EDGE = `(?:(?<![${LETTER}])(?=[${LETTER}])|(?<=[${LETTER}])(?![${LETTER}]))`;

const BLANKS = new RegExp(`[${BLANK}]+`);
const ENDS = new RegExp(`^[${BLANK}]+|[${BLANK}]+$`, 'g');

/** Without a byte order mark, and with one kind of line end. */
export const unix = (text: string): string => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
export const strip = (text: string): string => text.replace(ENDS, '');
/** Without these signs at both ends. */
export function stripOf(text: string, signs: string): string {
  let [from, to] = [0, text.length];
  while (from < to && signs.includes(text[from])) from++;
  while (to > from && signs.includes(text[to - 1])) to--;
  return text.slice(from, to);
}
export const words = (text: string): string[] => text.split(BLANKS).filter(Boolean);
/** All of it on one line. */
export const flat = (text: string): string => words(text).join(' ');
/** The first `most` signs. A sign outside of the usual ones, like an emoji, is one and not two. */
export const first = (text: string, most: number): string => (text.length <= most ? text : [...text].slice(0, most).join(''));
/** Text that stands for itself in a regular expression, with or without the flag `u`. */
export const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** The cells of one row of a table. */
export const cells = (line: string): string[] => stripOf(strip(line), '|').split('|').map(strip);

/** The order of names: by the numbers of their signs, the same on every system and in every country. */
export const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
/** The order of files: folder by folder, large and small letters alike. */
export function byPath(a: string, b: string): number {
  const [one, two] = [a, b].map((p) => p.toLowerCase().split('/'));
  const at = one.findIndex((part, k) => part !== two[k]);
  return at < 0 ? one.length - two.length || byName(a, b) : at >= two.length ? 1 : byName(one[at], two[at]);
}

export function slug(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/\d{4,}/g, '').replace(/^-+|-+$/g, '').slice(0, 40);
}

/** What a page holds, and a sentence for each line that is not in its shape. */
export interface Read<T> { items: T[]; bad: string[] }

/** Written like a sentence begins: one large letter, all others small. */
export const capital = (text: string): string => {
  const [one = '', ...rest] = text;
  return one.toUpperCase() + rest.join('').toLowerCase();
};
/** Text with its `{name}` filled in, each name once or more often. A name that is not given stays as it stands. */
export const filled = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : whole));
/** The number of the line in which this place stands; the first is 1. */
export const lineAt = (text: string, at: number): number => text.slice(0, at).split('\n').length;
