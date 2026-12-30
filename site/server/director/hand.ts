/** The words as they are handed to the director: what was typed, and beside it what a person at the page can see. Pure. */
import type { From } from '../../../core/formats/outside.ts';
import type { Said } from '../../shared/director.ts';
import { lineOf, pointWords } from './talk.ts';

/** `[ … ]` marks what the site adds to their words. `moment`: the frame of the film they point at. */
/** `atIt`: it is in the middle of its work. The words reach it between two steps, beside what the last one brought. */
export function handed({ words, on, pictures }: Said, moment?: string, atIt = false): string {
  const at = on ? pointWords(on) : '';
  return [words,
    at && `[They point at ${at}${moment ? `. This is that moment as a picture, look at it first: \`${moment}\`` : ''}]`,
    pictures?.length && `[They sent ${pictures.length === 1 ? 'a picture' : 'pictures'}. Look at ${pictures.length === 1 ? 'it' : 'them'} first: ${pictures.map((p) => `\`${p}\``).join(', ')}]`,
    atIt && '[The site: they wrote this while you work. Answer it now, in a sentence or two, before your next step. Then go on with your work.]',
  ].filter(Boolean).join('\n\n');
}

/** Whose words a hand-over holds; of several of theirs, what the newest points at. Nothing: the site's own. */
export function whose(theirs: Said[]): From {
  const pictures = theirs.flatMap((s) => s.pictures ?? []);
  const on = theirs.findLast((s) => s.on)?.on;
  return theirs.length ? { by: 'patron', ...(on ? { on } : {}), ...(pictures.length ? { pictures } : {}) } : {};
}

const MOST = 60;
const SIGNS = 12_000;
/** One long answer must not push out all that was said before it. */
const LONGEST = 500;
const short = (said: Said): Said => (said.words.length > LONGEST ? { ...said, words: `${said.words.slice(0, LONGEST)} (it goes on)` } : said);
/** The end of a talk, line by line as in its file, in so many signs at most. */
export function endOf(talk: Said[]): string {
  let text = '';
  for (const said of talk.slice(-MOST).reverse()) {
    const line = lineOf(short(said));
    if (text.length + line.length > SIGNS) break;
    text = line + text;
  }
  return text.trim();
}

/** Before the first words to a session that knows nothing. */
export function firstWords(talk: Said[], file: string): string {
  const end = endOf(talk);
  return end
    ? `[The site: you are new here. Another director talked with them before you. Begin as your instructions say a session begins, then answer. This is only the end of the talk, and long messages are cut. The whole of it is in \`${file}\`: read there before you say that something was not said.]\n\n${end}`
    : '[The site: this is the first talk. Begin as your instructions say a session begins, then answer.]';
}

/** To our own session, after somebody outside had the talk. `talk`: what was said since it left. */
export function backWords(talk: Said[], file: string): string {
  const end = endOf(talk);
  return `[The site: you direct again. A director from outside had this film meanwhile, so pages have changed: look with \`greenlight clock\` before you go on.${end ? ` This is the end of what was said here since you left; the whole of it is in \`${file}\`.]\n\n${end}` : ' Nothing was said here since you left.]'}`;
}

/** To a session that was cut off. `makers`: what was at work then, and is gone. */
export function afterCut(makers: string[], open: Said[]): string {
  return ['[The site: it was started again while you worked. What you were doing broke off.',
    makers.length ? ` These were at work and are stopped too: ${makers.join('; ')}. See what they left in their folders before you start them again.` : '',
    open.length ? ' Their words below had no answer yet; you may know some of them.]' : ' Go on where you were. Write to them only if there is something to say.]'].join('');
}
