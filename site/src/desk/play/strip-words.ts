/** Where their words stand under the strip: each hangs on a line from its draft, no line runs through words. Pure. */
import { cutWords } from './cut-words.ts';

export interface Hung { i: number; x: number; row: number; left: boolean; text: string }

const LETTER = 7.7;
const GAP = 8;

/** The first sentence, or as much of it as `most` letters hold. */
export function brief(words: string, most: number): string {
  const first = /^.+?[.!?](?=\s|$)/.exec(words)?.[0] ?? words;
  return cutWords(first.replace(/\.$/, ''), most);
}

const span = (h: Hung): [number, number] => {
  const wide = (h.text.length + 2) * LETTER + GAP;
  return h.left ? [h.x - wide, h.x] : [h.x, h.x + wide];
};
const crosses = (line: Hung, words: Hung) => {
  const [a, b] = span(words);
  return line.row >= words.row && line.x > a - GAP && line.x < b + GAP;
};
const clash = (a: Hung, b: Hung): boolean => {
  const [[a0, a1], [b0, b1]] = [span(a), span(b)];
  return (a.row === b.row && a0 < b1 + GAP && b0 < a1 + GAP) || crosses(a, b) || crosses(b, a);
};

/** From the last to the first, so that the early ones hang lower and pass before the later ones. What finds no place is left out. */
export function hang(items: { i: number; x: number; words: string }[], width: number, rows: number): Hung[] {
  const out: Hung[] = [];
  for (const { i, x, words } of [...items].reverse()) {
    const ways = [34, 22, 12].flatMap((most) => [false, true].flatMap((left) =>
      Array.from({ length: rows }, (_, row): Hung => ({ i, x, row, left, text: brief(words, most) }))));
    const free = ways.find((h) => span(h)[0] >= 0 && span(h)[1] <= width && !out.some((o) => clash(o, h)));
    if (free) out.unshift(free);
  }
  return out;
}
