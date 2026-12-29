/** The words as they are handed to the director: what was typed, and beside it what a person at the page can see. Pure. */
import type { Said } from '../../shared/director.ts';
import { lineOf, pointWords } from './talk.ts';

/** `[ … ]` marks what the site adds to their words. */
export function handed({ words, on, pictures }: Said): string {
  const at = on ? pointWords(on) : '';
  return [words,
    at && `[They point at ${at}]`,
    pictures?.length && `[They sent ${pictures.length === 1 ? 'a picture' : 'pictures'}. Look at ${pictures.length === 1 ? 'it' : 'them'} first: ${pictures.map((p) => `\`${p}\``).join(', ')}]`,
  ].filter(Boolean).join('\n\n');
}

const MOST = 24;
const SIGNS = 8000;
/** The end of a talk, as it stands in its file, in so many signs at most. */
export function endOf(talk: Said[]): string {
  let text = '';
  for (const said of talk.slice(-MOST).reverse()) {
    const line = lineOf(said);
    if (text.length + line.length > SIGNS) break;
    text = line + text;
  }
  return text.trim();
}

/** Before the first words to a session that knows nothing. */
export function firstWords(talk: Said[], file: string): string {
  const end = endOf(talk);
  return end
    ? `[The site: you are new here. Another director talked with them before you. Begin as your instructions say a session begins, then answer. This is the end of the talk so far; the rest is in \`${file}\`.]\n\n${end}`
    : '[The site: this is the first talk. Begin as your instructions say a session begins, then answer.]';
}

/** To a session that was cut off. `makers`: what was at work then, and is gone. */
export function afterCut(makers: string[], open: Said[]): string {
  return ['[The site: it was started again while you worked. What you were doing broke off.',
    makers.length ? ` These were at work and are stopped too: ${makers.join('; ')}. See what they left in their folders before you start them again.` : '',
    open.length ? ' Their words below had no answer yet; you may know some of them.]' : ' Go on where you were. Write to them only if there is something to say.]'].join('');
}
