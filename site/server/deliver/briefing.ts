/** The short briefing of a department: what stands in it word for word, what a small model is asked to pick, and what of its answer is taken. Pure. */

export interface Section { title: string; text: string }
const HEAD = /^===== (.+) =====$/;
/** The handover of `greenlight begin`, by its headings. */
export function sections(handover: string): Section[] {
  const out: { title: string; lines: string[] }[] = [];
  for (const line of handover.replaceAll('\r\n', '\n').split('\n')) {
    const title = HEAD.exec(line)?.[1];
    if (title) out.push({ title, lines: [] }); else out.at(-1)?.lines.push(line);
  }
  return out.map(({ title, lines }) => ({ title, text: lines.join('\n').trim() })).filter((s) => s.text);
}

/** Nobody shortens these: what the owner said of this very place, what the piece is, and what the department is for. Up to so many signs each. */
const WHOLE: [RegExp, number][] = [[/^WHAT .+ SAID HERE/, 4000], [/^NOTES OF (?!.* AND THE WHOLE )/, 2500], [/^THE PIECE /, 1500], [/^YOUR DEPARTMENT/, 1500]];
/** These it is told in the room, in other words. */
const LEFT = /^(BEFORE YOU |THE BOARD OF|MORE PAGES|WHERE THINGS LIE|YOUR MATERIALS)/;
const wholeOf = (title: string) => WHOLE.find(([form]) => form.test(title))?.[1];
/** A question of a form that nobody answered yet. */
const answered = (text: string): string => text.replace(/^\*\*[^*\n]+:\*\*[ \t]*\n(?=\s*(?:\n\*\*|\n[^\n]*$))/gm, '').replace(/\n{3,}/g, '\n\n');
const cut = (text: string, most: number): string => (text.length <= most ? text : `${text.slice(0, most).replace(/\n[^\n]*$/, '')}\n(cut here)`);

export const SYSTEM = `You prepare one department for a piece of work it is called to together with others. You are given the order and pages somebody searched out. Pick what this department needs for this order and make it short; leave out all the rest.
Answer in Markdown, 300 words at most, with these headings and no others, and leave out one that would stay empty:
## What matters here
Up to six lines: what the vision, the rules of the house and the owner's words ask of this trade in this work. Quote the owner word for word.
## Open first
Up to ten lines "- PATH:LINE what it is, and what for here". Copy each path exactly as it stands in the pages. Name what already exists and could be used or carried further before what explains.
## Take care
Up to five lines: known faults and rules of the house that this work will run into.
The department has the order, the page of the place and its own card already: never repeat them, and don't say what was not found. Write down nothing that does not stand in the pages. Give no advice of your own. Do not say who should do what.`;

/** What stands in the pages may be longer than is worth reading. */
const MOST_ASKED = 48_000;
export function question({ department, place, words, handover, found }: { department: string; place: string; words: string; handover: string; found: string }): string {
  const pages = sections(handover).filter((s) => wholeOf(s.title) === undefined && !LEFT.test(s.title));
  return cut([`THE DEPARTMENT: ${department}`, `THE PLACE: ${place}`, `THE ORDER: ${words}`, 'THE PAGES:',
    ...pages.map((s) => `===== ${s.title} =====\n${s.text}`), `===== FOUND WITH THE WORDS OF THE ORDER =====\n${found}`].join('\n\n'), MOST_ASKED);
}

const PATH = /[\w./-]*\/[\w./-]*\w/;
/** A line that names a path nobody handed in was made up. */
export const checked = (answer: string, pages: string): string => answer.split('\n').filter((line) => {
  if (!/^\s*[-*] /.test(line)) return true;
  const path = PATH.exec(line.replace(/[`*]/g, ''))?.[0];
  return !path || !/^\s*[-*] [`*]*[\w.-]+\//.test(line) || pages.includes(path);
}).join('\n').trim();

/** `picked`: missing where no model answered; then the lists stand as they were found. */
export function briefing({ handover, picked, file }: { handover: string; picked?: string; file: string }): string {
  const all = sections(handover);
  const whole = all.flatMap((s) => { const most = wholeOf(s.title); return most === undefined ? [] : [`## ${s.title}\n${cut(answered(s.text), most)}`]; });
  const lists = () => all.filter((s) => /^(MATERIALS OF|STOCK|FAULTS)/.test(s.title)).map((s) => `## ${s.title}\n${cut(s.text, 2000)}`);
  return [...whole, ...(picked ? [picked] : lists()), `All of it, with the vision and the rules of the house: ${file}. Search it before you decide something that hangs on them: grep -n "=====" ${file}`].join('\n\n');
}
