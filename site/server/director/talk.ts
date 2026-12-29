/** The lines of the talk: read, written, and what is still without an answer. Pure. */
import type { Point, Said } from '../../shared/director.ts';

const WHO = ['patron', 'director', 'site'];
const isText = (v: unknown): v is string => typeof v === 'string';

function read(line: string): Said | undefined {
  try {
    const one = JSON.parse(line) as Said;
    return one && isText(one.id) && isText(one.at) && isText(one.words) && WHO.includes(one.who) ? one : undefined;
  } catch { return undefined; }
}
/** A line that is not whole is left out. */
export const readTalk = (text: string): Said[] => text.split('\n').flatMap((line) => read(line) ?? []);
export const lineOf = (said: Said): string => `${JSON.stringify(said)}\n`;

const isWord = (s: Said) => s.who === 'patron' && !s.kind;

/** The patron's messages after the director's last words: what nobody has answered yet. */
export const unanswered = (talk: Said[]): Said[] =>
  talk.slice(talk.findLastIndex((s) => s.who === 'director' && !s.kind) + 1).filter(isWord);

/** The `most` messages before the one named, or the newest. */
export function pageOf(talk: Said[], most: number, before?: string): { said: Said[]; earlier: boolean } {
  const at = before ? talk.findIndex((s) => s.id === before) : talk.length;
  const end = at < 0 ? 0 : at;
  const from = Math.max(0, end - most);
  return { said: talk.slice(from, end), earlier: from > 0 };
}

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
export const pointWords = ({ thing, file, second }: Point): string =>
  [thing && thing !== 'film' ? thing : '', file ? `\`${file}\`` : '', second === undefined ? '' : `at ${second} s (${clock(second)})`].filter(Boolean).join(', ');
