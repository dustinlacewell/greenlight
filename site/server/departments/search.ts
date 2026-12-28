/** Words found in pages: every word must stand there, at the beginning of a word. Pure. */
import { cut } from './words.ts';

export interface Leaf { path: string; title: string; what?: string; /** all its words, small letters */ low: string; mtime: number }

/** "whales" finds "whale" as well. */
export const wordsOf = (asked: string): string[] =>
  [...new Set(asked.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w)))].slice(0, 8);

const LETTER = /[\p{L}\p{N}]/u;
/** Where a word begins with it, from `from` on. */
export function begins(low: string, word: string, from = 0): number {
  for (let at = low.indexOf(word, from); at >= 0; at = low.indexOf(word, at + 1)) if (at === 0 || !LETTER.test(low[at - 1])) return at;
  return -1;
}
function count(low: string, word: string, most: number): number {
  let n = 0;
  for (let at = begins(low, word); at >= 0 && n < most; at = begins(low, word, at + word.length)) n++;
  return n;
}

export function find(leaves: Leaf[], words: string[]): Leaf[] {
  if (!words.length) return [];
  const phrase = words.join(' ');
  return leaves.flatMap((leaf) => {
    if (!words.every((w) => begins(leaf.low, w) >= 0)) return [];
    const title = leaf.title.toLowerCase();
    const inTitle = words.filter((w) => begins(title, w) >= 0).length / words.length;
    const often = Math.min(...words.map((w) => count(leaf.low, w, 12)));
    const score = inTitle * 40 + (words.length > 1 && leaf.low.includes(phrase) ? 15 : 0) + (leaf.what && words.every((w) => begins(leaf.what!.toLowerCase(), w) >= 0) ? 10 : 0)
      + often * 1.5 - (/\/[ab]-(best|against-[ab])\.md$/.test(leaf.path) ? 6 : 0);
    return [{ leaf, score }];
  }).sort((a, b) => b.score - a.score || a.leaf.title.localeCompare(b.leaf.title)).map((x) => x.leaf);
}

const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]|^\s*(#+|[-*>]|\d+\.)\s+/gm, '').replace(/\s*\|\s*/g, ' · ').replace(/^[\s·]+|[\s·]+$/g, '').replace(/\s+/g, ' ');

/** The sentence in which most of the words stand together. */
export function sentence(text: string, words: string[], most = 230): string {
  const pieces = text.replace(/^(#{1,6} .*)$/gm, '\n$1\n').split(/\n\s*\n|\n(?=\s*(?:[-*|#>]|\d+\.) ?)/).flatMap((p) => plain(p).split(/(?<=[.!?])\s+(?=["'(A-Z0-9])/));
  let best = '', high = 0;
  for (const piece of pieces) {
    const low = piece.toLowerCase();
    const n = words.filter((w) => begins(low, w) >= 0).length + (piece.split(' ').length > 5 ? 0.5 : 0);
    if (n >= 1 && n > high) { high = n; best = piece; }
  }
  if (best.length <= most) return best;
  const at = Math.min(...words.map((w) => begins(best.toLowerCase(), w)).filter((n) => n >= 0));
  if (at < most - 60) return cut(best, most);
  return `…${cut(best.slice(at - 60).replace(/^\S*\s/, ''), most)}`;
}
