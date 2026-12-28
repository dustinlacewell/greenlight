/**
 * How much of each of their words is shown, so that all of them together can be read in the time there is. Each begins
 * with its first sentence. Too long: the one that loses least stops at an earlier breath. Time left: the one that
 * needs least gets its next sentence. Pure.
 */
import { cutWords, thoughts } from './cut-words.ts';

const LETTERS_A_SECOND = 15;
const SAID_LEAST = 2.5;
/** Two lines on the picture. */
const LONGEST = 160;
const SHORTEST = 40;

export const reading = (words: string): number => Math.max(SAID_LEAST, words.length / LETTERS_A_SECOND);

/** From the shortest to the longest way to show one of them, and the place of its first sentence in that. */
interface Ways { all: string[]; at: number }

function waysOf(words: string): Ways {
  const { whole, parts } = thoughts(words);
  const fit = (list: string[]) => list.filter((t) => t.length <= LONGEST);
  const all = [...fit(parts), ...fit(whole)];
  if (!all.length) return { all: [cutWords(words, LONGEST)], at: 0 };
  return { all, at: Math.min(fit(parts).length, all.length - 1) };
}

export function excerpts(words: string[], seconds: number): string[] {
  const ways = words.map(waysOf);
  const firsts = ways.map((w) => w.all[w.at].length);
  const shown = (w: Ways) => w.all[w.at];
  const need = () => ways.reduce((n, w) => n + reading(shown(w)), 0);
  while (need() > seconds) {
    const kept = (w: Ways) => w.all[w.at - 1].length / firsts[ways.indexOf(w)];
    const [least] = ways.filter((w) => w.at > 0 && reading(shown(w)) > SAID_LEAST).sort((a, b) => kept(b) - kept(a));
    if (!least) return ways.map((w) => cutWords(shown(w), SHORTEST));
    least.at--;
  }
  for (;;) {
    const cost = (w: Ways) => reading(w.all[w.at + 1]) - reading(shown(w));
    const [next] = ways.filter((w) => w.at + 1 < w.all.length && need() + cost(w) <= seconds).sort((a, b) => cost(a) - cost(b));
    if (!next) return ways.map(shown);
    next.at++;
  }
}
