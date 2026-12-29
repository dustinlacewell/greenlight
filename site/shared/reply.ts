/**
 * A reply carries the words it replies to as quoted lines before its own: whoever reads the talk, a person or the
 * director, reads them in their place. `to` names the message they are from. Pure.
 */
import type { Said } from './director.ts';

export interface Quote { /** the message */ to: string; words: string }

/** more than this is known well enough from its beginning */
const MOST = 600;
const LINE = /^> ?/;

function quotedLines(words: string): string {
  const all = words.replace(/\r/g, '').replace(/\n\s*\n+/g, '\n').trim();
  const some = all.length > MOST ? `${all.slice(0, MOST - 1).trimEnd()}…` : all;
  return some.split('\n').map((line) => `> ${line}`).join('\n');
}
export const replyWords = (quote: Quote | undefined, words: string): string => (quote ? `${quotedLines(quote.words)}\n\n${words}`.trimEnd() : words);

/** The two halves again. Lines with a > that somebody typed without replying stay their own words. */
export function replyIn({ words, to, kind }: Pick<Said, 'words' | 'to' | 'kind'>): { quote?: Quote; words: string } {
  if (!to || kind === 'answer') return { words };
  const lines = words.split('\n');
  const end = lines.findIndex((line) => !LINE.test(line));
  const quoted = end < 0 ? lines : lines.slice(0, end);
  if (!quoted.length) return { words };
  return { quote: { to, words: quoted.map((line) => line.replace(LINE, '')).join('\n') }, words: end < 0 ? '' : lines.slice(end).join('\n').trim() };
}
