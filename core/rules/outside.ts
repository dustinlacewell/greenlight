/** What holds between the site and a director from outside (docs/formats/outside.md). Pure. */
import type { Mail, Sign, Word } from '../formats/outside.ts';

/** So long a word holds. After it the one outside is handed everything again: its memory may have been cut without its knowing. */
export const HOLDS = 4 * 3600_000;
/** So long without a sign, and it counts as away. */
export const AWAY = 10 * 60_000;
/** So long with nothing for it, and it is told to end its work: each call costs it a turn with its whole memory. */
export const QUIET = 15 * 60_000;

/** `old`: it ran out. `wrong`: it never was the word, or a newer one took its place. */
export type Standing = 'good' | 'none' | 'wrong' | 'old';
export function standing(known: Word | undefined, word: string | undefined, now: number): Standing {
  if (!word) return 'none';
  if (known?.word !== word) return 'wrong';
  return now < known.until ? 'good' : 'old';
}

/** What it has not named as received, the oldest first. */
export const waiting = (mail: readonly Mail[], { got }: Sign): Mail[] => mail.filter((one) => one.n > got);

/** The number of the newest thing that was ever for it. */
export const latest = (mail: readonly Mail[], { out, got }: Sign): number => Math.max(out, got, mail.at(-1)?.n ?? 0);

/** Its sign after an answer to number `to`, which it read without a call of `next`: it has all up to there, and its turn is over if nothing newer waits. */
export const answered = (sign: Sign, to: number, now: number): Sign => signed(signed(sign, { now, out: to }), { now, got: to, idle: true });

const PICTURE = /!\[[^\]\n]*\]\(\s*([^)\n]+?)\s*\)/g;
/** The files a message shows, as it writes them: `![words](path#t=12)`. Addresses in the net are none. */
export const shownIn = (words: string): string[] => [...words.matchAll(PICTURE)].map((m) => m[1].replace(/#[^#]*$/, '')).filter((path) => !/^\w+:\/\//.test(path));

/** Its sign after a call. `got`: the number it names; `out`: what this call hands it; `idle`: its turn is over with it, if nothing is left that it did not name; left out, it stays as it was. */
export function signed(sign: Sign, { now, got = 0, out = 0, idle }: { now: number; got?: number; out?: number; idle?: boolean }): Sign {
  const next = { at: now, out: Math.max(sign.out, out), got: Math.max(sign.got, Math.min(got, sign.out)) };
  // What was handed to a call that broke off is still to be done.
  const rests = !out && next.got >= next.out && (idle || sign.idle);
  return { ...next, idle: rests, ...(rests && (idle || idle === undefined && sign.quiet !== undefined) ? { quiet: sign.sent ? now : sign.quiet ?? now } : {}) };
}

/** `since`: when it was first listened for. `life`: when it was last seen alive in another way than by its sign. */
export const isAway = (sign: Sign, since: number, now: number, life = 0): boolean => (!!sign.sent && life <= sign.at) || now - (Math.max(sign.at, life) || since) >= AWAY;

/** Cut into parts of at most `most` signs: between pages where that goes; a page that is longer alone at a line, a line that is longer alone anywhere. The parts joined are the pages joined. */
export function cut(pages: readonly string[], most: number): string[] {
  const parts: string[] = [];
  let part = '';
  const put = (piece: string): void => {
    if (part && part.length + piece.length > most) { parts.push(part); part = ''; }
    part += piece;
  };
  for (const page of pages) {
    if (page.length <= most) { put(page); continue; }
    if (part) { parts.push(part); part = ''; }
    for (const line of page.match(/[^\n]*\n|[^\n]+/g) ?? []) for (const piece of pieces(line, most)) put(piece);
  }
  return part || !parts.length ? [...parts, part] : parts;
}
/** Never through the middle of a sign that is written as two. */
function pieces(line: string, most: number): string[] {
  const out: string[] = [];
  let left = line;
  while (left.length > most) {
    const at = /[\ud800-\udbff]/.test(left[most - 1]) ? most - 1 : most;
    out.push(left.slice(0, at));
    left = left.slice(at);
  }
  return left ? [...out, left] : out;
}
