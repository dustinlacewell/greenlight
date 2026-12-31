/** What a maker learned and won, and what was asked of others (docs/formats/look-backs.md). Pure. */
import { every, pattern } from './patterns.ts';
import { flat, stripOf, words } from './text.ts';

/** What the answer to an open line begins with. */
export const isAnswer = (text: string): boolean => pattern(String.raw`^(changed|refused|waits|let go): \S`).test(text);
const FILE = pattern(String.raw`[\w.-]+(?:/[\w.-]+)+|[\w-]+\.\w{1,5}\b`, 'g');
const WON = pattern(String.raw`^(?:[^\w]|\d)*Won:[^\w\n]*(.+?) *-> *kept:[^\w\n]*(\S+)`, 'gm');
const FEWEST_WORDS = 5;

/** Every file named after `changed:`, each once. */
export function changedFiles(text: string): string[] {
  const lines = every(/changed: ?([^\n]*)/g, text).map((m) => m[1]);
  return [...new Set(lines.flatMap((line) => every(FILE, line).map((m) => m[0].replace(/\.+$/, ''))))];
}

/** `named`: the page as it stands there, which may be short for its path; `does`: what the look-back says of it. */
export interface NamedChange { named: string; does?: string }

const PATH = '`?((?:[\\w.-]+/)+[\\w.-]*|[\\w-]+\\.(?:md|py|cuh?|c|ts|js|sh|json))`?';
const FIRST = new RegExp(`^${PATH}`);
const NEXT = new RegExp(`^(?:,? and|,) ${PATH}`);
/** One thing said in the page: a list item or a paragraph, on one line. */
const pieces = (body: string) => body.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) )/).map(flat);

/** Where in the page it stands says nothing to who has not opened it. */
const SPOT = /^(?:(?:part \d+|(?:first|last) (?:part|paragraph|line))(?:[,:] *|$))+/i;

/** The first sentence, without the marks around it. One that speaks of a further page does not tell of this one. */
function saidOfIt(rest: string): string | undefined {
  const first = rest.replace(/^[\s,:;.(]+/, '').split(/(?<=[.!?]["”)]?) +(?=[A-Z"“])/)[0];
  if (/[\w-]\.(?:md|py|cuh?|ts|sh)\b/.test(first)) return;
  const said = first.replace(/[*`]/g, '').replace(/[\s.,;:)]+$/, '').replace(/^["“]([^"“”]*)["”]$/, '$1').replace(SPOT, '').trim();
  return said ? said.charAt(0).toUpperCase() + said.slice(1) : undefined;
}

/**
 * What the body says was changed, for a reader: the pages named right behind `changed:`, and what is said of each.
 * `changedFiles` takes more, every file named further on in that line, for a hand-in to look at.
 */
export function namedChanges(body: string): NamedChange[] {
  const out: NamedChange[] = [];
  for (const piece of pieces(body)) for (const tail of piece.split(/\bchanged: */i).slice(1)) {
    const again = /^the same page\b/i.exec(tail);
    const last = out.at(-1)?.named;
    const found = again && last ? [last] : [];
    let rest = again ? tail.slice(again[0].length) : tail;
    for (let m = again ? null : FIRST.exec(rest); m; m = NEXT.exec(rest)) {
      found.push(m[1].replace(/[./]+$/, ''));
      rest = rest.slice(m[0].length);
    }
    const does = saidOfIt(rest);
    out.push(...found.map((named) => ({ named, ...(does ? { does } : {}) })));
  }
  return out;
}

/** What was won, and the file where it is kept. */
export const won = (text: string): { what: string; file: string }[] => every(WON, text)
  .map((m) => ({ what: stripOf(m[1], ' *_`"'), file: stripOf(m[2], '`.,;:)*') })).filter((w) => words(w.what).length >= FEWEST_WORDS);

/** Why there was nothing to change or to win, when that is said in a whole sentence: eight words at least. */
const reason = (opening: string, text: string): string => pattern(String.raw`^${opening}: (\S+(?: \S+){7}.*)$`, 'm').exec(text)?.[1] ?? '';
export const nothingNew = (text: string): string => reason('Nothing new', text);
export const nothingWon = (text: string): string => reason('Nothing won', text);

/**
 * The last paragraph that begins "We learned", as it stands, whole or not: for whoever shows it. `learned` is empty where
 * it lacks the form a hand-in asks for.
 */
export const learnedSaid = (body: string): string | undefined =>
  pieces(body).findLast((p) => /^[*_"]*we learned\b/i.test(p))?.replace(/[*_`]/g, '');

/** The one sentence for the director, "We learned ..., so from now on ...". */
export function learned(text: string): string {
  const found = every(pattern(String.raw`^[*_"]*(We learned\b.+?\bso from now on\b.+)$`, 'gm'), text);
  return found.length && !text.includes('We learned ...') ? found.at(-1)![1].replace(/[*_`"]/g, '').trim() : '';
}

/** Whether the first question has an answer, or the page is still the one that was laid down. */
export const isEmptyForm = (text: string): boolean => !pattern(String.raw`^1\. \*\*What happened:\*\* \S`, 'm').test(text) && text.includes('We learned ...');

/** The departments an open line speaks to, "- [ ] light, sound and motion: words"; none when it is not one. */
export function askedOf(line: string, departments: readonly string[]): string[] {
  const m = /^- \[ \] ([a-z][a-z, -]*?): /.exec(line);
  const who = m ? m[1].split(/, ?| and /) : [];
  return who.every((name) => departments.includes(name)) ? who : [];
}
export const openLines = (text: string, departments: readonly string[]): string[] => text.split('\n').filter((line) => askedOf(line, departments).length);
export const answeredLine = (line: string, answer: string): string => `${line.replace('- [ ]', () => '- [x]')} -> ${answer}`;

export const lookBackForm = (job: string, day: string): string => `---
what: look-back on ${job}: the one thing worth knowing
state: raw
basis: seen
from: ${job}, ${day}
---
# ${job}

1. **What happened:**
2. **Changed:** What is different for the next maker? Name the file: a page, a check or a tool.
3. **Won:** Which look, trick or tool is there now that we did not have? Each on a line of its own, and kept where others can call it: in stock or in a master.

Won: ... -> kept: ...

4. **For others:** one line each, \`- [ ] DEPARTMENT: what and why\`

We learned ..., so from now on ...
`;
