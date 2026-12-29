/**
 * A line of theirs, taken apart: what the site wrote in their name, their own words, and the marks behind them. Only
 * their words are gone on with; the rest stays as it was. Pure.
 */

import { pictureMarks, takePictureMarks } from './pictures.ts';

/** A word of theirs that can be opened again. `page`: "notes" or a verdict page; `key`: the thing or the film. */
export interface Again { page: string; when: string; key: string; said: string; writing?: boolean }

/** `marked`: the file of the frame they drew on (shared/marked.ts). `pictures`: those they sent with it. */
export interface Marked { rest: string; marked?: string; pictures?: string[]; finished?: string; writing?: boolean; before?: string }

/** "... {marked vision/marks/x/y.png} {picture vision/marks/x/z.jpg} {finished 22:07} {still writing} {answered before: ...}" at the end of a note. */
export function readMarks(text: string): Marked {
  const out: Marked = { rest: text };
  const take = (form: RegExp): string | undefined => {
    const m = form.exec(out.rest);
    if (!m) return undefined;
    out.rest = out.rest.slice(0, m.index);
    return m[1] ?? '';
  };
  const before = take(/ \{answered before: (.*)\}$/);
  const writing = take(/ \{still writing\}$/);
  const finished = take(/ \{finished ([\d: -]+)\}$/);
  const { rest, pictures } = takePictureMarks(out.rest);
  out.rest = rest;
  const marked = take(/ \{marked ([\w./-]+)\}$/);
  const of = take(/ \{of ([\w./-]+)\}$/);
  return { ...out, marked, pictures, before, writing: writing !== undefined || undefined, finished };
}

export const writeMarks = ({ rest, marked, pictures, finished, writing, before }: Marked): string =>
  `${rest}${marked ? ` {marked ${marked}}` : ''}${pictureMarks(pictures)}${finished ? ` {finished ${finished}}` : ''}${writing ? ' {still writing}' : ''}${before ? ` {answered before: ${before}}` : ''}`;

const GRADE = '(?:loved|liked|mixed|refused|not judged)';
/** The beginnings the site writes itself (shared/choice-words.ts, the green light, a question). */
const HEADS = [
  /^Answered earlier on the phone(?:\. |: )/,
  /^Bring back: "[^"]*"(?:: |$)/,
  /^On "[^"]*"(?:: |$)/,
  /^Picked options? \d(?:,? (?:and )?\d)* of \d(?:: |$)/,
  /^None of the \d(?:: |$)/,
  new RegExp(`^Judged \\d options: \\d ${GRADE}(?:, \\d ${GRADE})*(?:: |$)`),
  /^About the \d options: /,
  /^Answered (?:".*?" )?in words, picked nothing: /,
  /^Answered (?:".*?" )?with a (?:drawing|picture), picked nothing(?:: |$)/,
  /^Drawn on option [1-9](?:: |$)/,
  /^Answered ".*?": .*?(?:: |$)/,
  /^(?:Make it|Not yet|No)(?:: |$)/,
  /^(?:loved|liked|mixed|refused)(?:: |$)/,
  /^Reply to \d{4}-\d\d-\d\d(?: \d\d:\d\d)?(?: "[^"]*")?(?:: |$)/,
];

/** What a line that answers an earlier one begins with. `begins`: the first words of what it answers (threads.ts, `quoted`). */
export const replyHead = (when: string, begins: string): string => `Reply to ${when}${begins ? ` "${begins}"` : ''}: `;
export function answering(words: string): { when: string; begins?: string } | undefined {
  const m = /^Reply to (\d{4}-\d\d-\d\d(?: \d\d:\d\d)?)(?: "([^"]*)")?(?:: |$)/.exec(words);
  return m ? { when: m[1], ...(m[2] ? { begins: m[2] } : {}) } : undefined;
}

export function splitSaid(words: string): { head: string; said: string } {
  for (const form of HEADS) {
    const m = form.exec(words);
    if (!m) continue;
    const inner = splitSaid(words.slice(m[0].length));
    return { head: m[0] + inner.head, said: inner.said };
  }
  return { head: '', said: words };
}

export function joinSaid(head: string, said: string): string {
  if (!head) return said;
  return /(: |\. )$/.test(head) ? `${head}${said}` : `${head}: ${said}`;
}
