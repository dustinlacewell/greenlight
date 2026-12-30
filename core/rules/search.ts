/** Bare words, and how well a text answers a need (BM25). Pure. */

const COMMON = new Set(`a an the and or but if then than so as of in on at by for from to into onto with without over under out up down off
is are was were be been being am do does did done has have had having
i me my we us our ours you your he she it its they them their this that these those there here
what which who whom whose when where why how not no nor yes can could may might must shall should will would
about also any all both each few more most much many some such only just very too own same other another again once now one two
get gets got make makes made like want need needs know see look looks looking
it's don't doesn't isn't didn't can't won't i'm we're that's let lets say says said thing things way ways something anything nothing`.split(/\s+/));
const ENDINGS = ['ings', 'ing', 'edly', 'ed', 'es', 's', 'ly'];
const known = new Map<string, string>();

function stemmed(whole: string): string {
  let word = whole.endsWith("'s") ? whole.slice(0, -2) : whole;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  const end = ENDINGS.find((e) => word.endsWith(e) && word.length - e.length > 2 && !(e === 's' && 'su'.includes(word.at(-2)!)));
  if (end) word = word.slice(0, -end.length);
  if (word.length > 3 && word.at(-1) === word.at(-2) && !'lsz'.includes(word.at(-1)!)) word = word.slice(0, -1);
  return word.length > 3 && word.endsWith('e') ? word.slice(0, -1) : word;
}
/** moving, moves, moved: one word */
export function stem(word: string): string {
  if (word.length < 4) return word;
  let out = known.get(word);
  if (out === undefined) known.set(word, out = stemmed(word));
  return out;
}

export const split = (text: string): string[] => text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?|\p{Nd}+/gu) ?? [];
/** The words that carry the meaning, as they were typed; then without their endings. */
export const telling = (text: string): string[] => split(text).filter((w) => !COMMON.has(w));
export const bare = (text: string): string[] => telling(text).map(stem);
/** The common words, too: for names of several words. */
export const every = (text: string): string[] => split(text).map(stem);

/** `places`: for each word, in which texts it stands and how often. `sizes`: the words of each text; `mean`: of all of them. `length`: how much the length of a text says, from 0 to 1. */
export interface Known { places: Map<string, [text: number, often: number][]>; sizes: Map<number, number>; mean: number; length?: number }
/** The texts and their scores. A rare word counts more than a common one, a short text more than a long one. `asked`: each word with its weight. */
export function scores(asked: Map<string, number>, { places, sizes, mean, length: b = .6 }: Known): Map<number, number> {
  const [k, out] = [1.4, new Map<number, number>()];
  for (const [word, weight] of asked) {
    const found = places.get(word) ?? [];
    const rare = Math.log(1 + (sizes.size - found.length + .5) / (found.length + .5));
    for (const [text, often] of found) out.set(text, (out.get(text) ?? 0) + weight * rare * often * (k + 1) / (often + k * (1 - b + b * sizes.get(text)! / mean)));
  }
  return out;
}
/** For texts that are few, each a list of words. */
export function knownOf(texts: string[][]): Known {
  const places: Known['places'] = new Map();
  for (const [n, words] of texts.entries()) {
    const often = new Map<string, number>();
    for (const word of words) often.set(word, (often.get(word) ?? 0) + 1);
    for (const [word, count] of often) places.set(word, [...(places.get(word) ?? []), [n, count]]);
  }
  const sizes = new Map(texts.map((words, n) => [n, words.length]));
  return { places, sizes, mean: texts.flat().length / Math.max(1, texts.length) || 1 };
}
