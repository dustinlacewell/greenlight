/** What of a film still sticks to a page of craft. The page leaves the production only when nothing does. Pure. */
import { every, pattern } from '../formats/patterns.ts';
import { byName, escaped, lineAt, words } from '../formats/text.ts';

const form = (source: string) => pattern(source, 'g');
const LEAKS: readonly (readonly [string, RegExp])[] = [
  ['a mail address', form(String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+`)],
  ['an address of a site', form(String.raw`https?://\S+`)],
  ['a path of one computer', form(String.raw`(?<![\w${'`'}])[A-Za-z]:[\\/]\S*|/(?:home|Users)/\S+`)],
  ['a file of the production', form(String.raw`[\w./-]+\.(?:png|jpe?g|mp4|mov|mkv|webm|wav|flac|exr|npy|npz)\b`)],
  ['a long code', form(String.raw`\b[0-9a-f]{12,}\b`)],
  ['a day', form(String.raw`\b20\d\d-\d\d-\d\d\b`)],
];
const QUOTED_WORDS = 4;

export interface Leak { line: number; what: string; words: string }

/** `names`: film, people, areas, pieces, jobs. `said`: the patron's sentences. */
export function leaks(text: string, names: Iterable<string>, said: Iterable<string>): Leak[] {
  const found: Leak[] = [];
  const add = (at: number, what: string, words: string) => { found.push({ line: lineAt(text, at), what, words }); };
  for (const [what, leak] of LEAKS) for (const m of every(leak, text)) add(m.index!, what, m[0]);
  for (const name of names) {
    const spoken = name.toLowerCase().split(/[- ]/).map(escaped).join(String.raw`[-\s]`);
    for (const m of every(pattern(String.raw`(?<!\w)${spoken}(?!\w)`, 'gi'), text)) add(m.index!, 'a name of the film', m[0]);
  }
  const { flat, places } = flatOf(text.toLowerCase());
  for (const piece of [...said].flatMap(quotes)) {
    const at = flat.indexOf(piece);
    if (at >= 0) add(places[at], "the patron's words", piece);
  }
  const once = new Map(found.map((l) => [`${l.line}|${l.what}|${l.words}`, l]));
  return [...once.values()].sort((a, b) => a.line - b.line || byName(a.what, b.what) || byName(a.words, b.words));
}

const COMMON = new Set(['film', 'the film', 'the patron', 'patron', 'opening', 'end', 'title', 'titles', 'trailer', 'intro', 'outro']);
/** Which names of a film would give it away: not the short and the common ones, and not those of departments, which every film has. */
export const telling = (names: Iterable<string>, departments: readonly string[]): string[] =>
  [...new Set(names)].filter((name) => [...name].length > 3 && !COMMON.has(name.toLowerCase()) && !departments.includes(name)).sort(byName);

/** Letters and single spaces only, with the place each letter came from: quotes hide behind commas and line ends. */
function flatOf(text: string): { flat: string; places: number[] } {
  let [flat, gap]: [string, boolean] = ['', false];
  const places: number[] = [];
  const put = (sign: string, at: number) => { flat += sign; for (let k = 0; k < sign.length; k++) places.push(at); };
  let at = 0;
  for (const sign of text) {
    if (/[\p{L}\p{N}']/u.test(sign)) {
      if (gap && flat) put(' ', at);
      put(sign, at);
      gap = false;
    } else gap = true;
    at += sign.length;
  }
  return { flat, places };
}
/** Runs of the patron's words that are long enough to be theirs. */
const quotes = (sentence: string): string[] =>
  sentence.toLowerCase().split(/[.!?;:\n]+/).map((part) => flatOf(part).flat).filter((flat) => words(flat).length >= QUOTED_WORDS);

/** In the shared craft a page says that it comes from use, not from whom. */
export const withOrigin = (text: string): string => text.replace(/^from: [^\n]*$/m, 'from: offered by a production');
