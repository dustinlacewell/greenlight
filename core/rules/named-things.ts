/** What of the production's own word list a need speaks of (docs/formats/words.md). Pure. */
import type { Sign, Thing } from '../formats/wordlist.ts';
import { bare, every, knownOf, scores } from './search.ts';

const [MOST_THINGS, MOST_SIGNS] = [3, 2];

const standsIn = (name: string[], said: string[]): boolean => said.some((_, at) => name.every((word, k) => said[at + k] === word));

/** The things whose name or other name stands in the need: the longest name first, then the earliest. */
export function thingsIn(need: string, things: readonly Thing[]): Thing[] {
  const said = every(need);
  const byRank = (a: number[], b: number[]) => a.map((x, k) => x - b[k]).find((d) => d) ?? 0;
  return things.flatMap((thing) => {
    const hits = thing.names.map(every).flatMap((name, also) => (name.length && standsIn(name, said) ? [[-name.length, said.indexOf(name[0]), also]] : []));
    if (!hits.length) return [];
    const [length, at, also] = hits.sort(byRank)[0];
    return [{ thing, rank: [length, also > 0 ? 1 : 0, at] }];
  }).sort((a, b) => byRank(a.rank, b.rank)).slice(0, MOST_THINGS).map((f) => f.thing);
}

/** The signs that say what the need says: two words in common at least, and a quarter of all its words. */
export function signsIn(need: string, signs: readonly Sign[], least = .25): Sign[] {
  const texts = signs.map((s) => bare(s.seen));
  const said = new Set(bare(need));
  const found = [...scores(new Map([...said].map((w) => [w, 1])), knownOf(texts))];
  const best = Math.max(0, ...found.map(([, score]) => score));
  const common = (k: number) => new Set(texts[k].filter((w) => said.has(w))).size;
  return found.filter(([k, score]) => common(k) >= 2 && common(k) >= least * said.size && score >= .75 * best)
    .sort((a, b) => b[1] - a[1]).slice(0, MOST_SIGNS).map(([k]) => signs[k]);
}
