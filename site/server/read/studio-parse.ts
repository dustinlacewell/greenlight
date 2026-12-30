/** The crew's pages, from text to data: front matter, a charter, a work list, a recorded talk. Pure. */
import type { StudioTurn } from '../../shared/studio-types.ts';

export interface Front { what?: string; body: string }
/** The body comes with plain line ends: many pages here are written on Windows. */
export function front(written: string): Front {
  const text = written.replace(/\r\n?/g, '\n');
  const m = /^\uFEFF?---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { body: text };
  return { what: /^what:[ \t]*(.+)$/m.exec(m[1])?.[1].trim(), body: text.slice(m[0].length) };
}
export const heading = (body: string): string | undefined => /^# +(.+)$/m.exec(body)?.[1].replace(/[`*]/g, '').trim();

export interface Charter { question: string; owns: string; hands: string; digs: string[] }
export function charter(text: string): Charter {
  const { body } = front(text);
  const line = (name: string) => new RegExp(`^\\*\\*${name}:\\*\\*[ \\t]*(.+)$`, 'm').exec(body)?.[1].trim() ?? '';
  const digs = /^\*\*Digs in:\*\*[ \t]*\r?\n((?:[ \t]*-.*(?:\r?\n|$))+)/m.exec(body)?.[1] ?? '';
  return { question: line('Its question'), owns: line('Owns'), hands: line('Hands over'), digs: [...digs.matchAll(/`knowledge\/([\w-]+)\/?`/g)].map((m) => m[1]) };
}

/** `- areas/harbour/first-boat | three ways to tip a boat` */
export function workRows(text: string): { path: string; words: string }[] {
  return [...front(text).body.matchAll(/^- +([\w./-]+) *\| *(.+)$/gm)]
    .filter((m) => !m[1].includes('..'))
    .map((m) => ({ path: m[1].replace(/\/+$/, ''), words: m[2].trim() }));
}

/** A talk's page: `## 19:17 The director` starts a turn. Headings inside what was said stay words. */
export function turns(body: string): StudioTurn[] {
  const cut = body.split(/^## (\d\d:\d\d) The (director|maker)[ \t]*$/m);
  const out: StudioTurn[] = [];
  for (let i = 1; i + 2 < cut.length; i += 3) out.push({ hour: cut[i], who: cut[i + 1] as StudioTurn['who'], text: cut[i + 2].trim() });
  return out;
}

/** The piece of a text around the words searched for. */
export function snippet(text: string, words: string): string | undefined {
  const at = text.toLowerCase().indexOf(words.toLowerCase());
  if (at < 0) return;
  const from = Math.max(0, at - 60);
  return `${from ? '…' : ''}${text.slice(from, at + words.length + 90).replace(/\s+/g, ' ').trim()}…`;
}

/** Lines of a hand-back that only say where files lie. */
const WHERE = /^(pages?|pictures?|paths?|look[- ]?backs?|files?|sheets?|clips?|handbook|notes|where)\b[^.]{0,24}:/i;
const PATH = /(?:[A-Z]:)?[\w.*{},-]*(?:[/\\][\w.*{},-]+){2,}[/\\]?/g;
/** A path said as its last name alone. */
const named = (line: string) => line.replace(PATH, (found) => {
  const end = /[.,]*$/.exec(found)![0];
  return found.slice(0, found.length - end.length).replace(/[/\\]+$/, '').split(/[/\\]/).pop() + end;
});
const words = (line: string) => line.split(/\s+/).filter(Boolean).length;

/** The first sentence a maker said of the work when handing it back. */
export function came(handBack: string): string | undefined {
  const line = handBack.split('\n')
    .map((l) => l.replace(/\*\*|`/g, '').replace(/^\s*([-*>]|\d+\.|#+)\s+/, '').trim())
    .find((l) => words(l) > 2 && !l.endsWith(':') && !WHERE.test(l) && words(l.replace(PATH, '')) > 2);
  if (!line) return;
  const sentences = named(line).split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/);
  let to = 1;
  // "Done." alone says nothing: the sentence after goes with it.
  while (to < sentences.length && words(sentences.slice(0, to).join(' ')) < 4) to++;
  const out = sentences.slice(0, to).join(' ');
  return out.length > 260 ? `${out.slice(0, 257).replace(/\s+\S*$/, '')}…` : out;
}
