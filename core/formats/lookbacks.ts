/** What a maker learned and won, and what was asked of others (docs/formats/look-backs.md). Pure. */
import { every, pattern } from './patterns.ts';
import { stripOf, words } from './text.ts';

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
/** What was won, and the file where it is kept. */
export const won = (text: string): { what: string; file: string }[] => every(WON, text)
  .map((m) => ({ what: stripOf(m[1], ' *_`"'), file: stripOf(m[2], '`.,;:)*') })).filter((w) => words(w.what).length >= FEWEST_WORDS);

/** Why there was nothing to change or to win, when that is said in a whole sentence: eight words at least. */
const reason = (opening: string, text: string): string => pattern(String.raw`^${opening}: (\S+(?: \S+){7}.*)$`, 'm').exec(text)?.[1] ?? '';
export const nothingNew = (text: string): string => reason('Nothing new', text);
export const nothingWon = (text: string): string => reason('Nothing won', text);

/** The one sentence for the director. */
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
