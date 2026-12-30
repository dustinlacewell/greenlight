/** The head of a page and the text below it (docs/formats/page-heads.md). Pure. */
import { first, flat, strip, unix, words } from './text.ts';

const HEAD = /^---\n([\s\S]*?)\n---(?:\n|$)/;
const STATES = ['raw', 'argued', 'signed'];

/** A line of the head with nothing behind its name is not there. */
export function frontMatter(text: string): { head: Record<string, string>; body: string } {
  const page = unix(text);
  const m = HEAD.exec(page);
  if (!m) return { head: {}, body: page };
  const pairs = m[1].split('\n').map((line) => [strip(line.split(':', 1)[0]), strip(line.slice(line.indexOf(':') + 1)), line.indexOf(':')] as const);
  return { head: Object.fromEntries(pairs.filter(([name, value, at]) => at > 0 && name && value)), body: page.slice(m[0].length) };
}
export const head = (text: string): Record<string, string> => frontMatter(text).head;
export const body = (text: string): string => strip(frontMatter(text).body);

/** What a page is about: its `what` line, else its first heading, else its first words. */
export function what(text: string): string {
  const named = head(text)['what'];
  return named ?? /^#+ ([^\n]+)$/m.exec(text)?.[1] ?? first(flat(body(text)), 90);
}

/** Why others cannot use the head of this page. */
export function faults(text: string): string[] {
  const has = head(text);
  if (!Object.keys(has).length) return ['has no head'];
  const out = ['what', 'state', 'basis', 'from'].filter((k) => !(k in has)).map((k) => `has no \`${k}\` line`);
  if ('state' in has && !STATES.includes((words(has['state'].split(',')[0])[0] ?? '').replace(/^[;:]+|[;:]+$/g, ''))) out.push(`has a state that is none of ${STATES.join(', ')}`);
  return out;
}

export const top = (about: string, state: string, basis: string, origin: string, title: string): string =>
  `---\nwhat: ${about}\nstate: ${state}\nbasis: ${basis}\nfrom: ${origin}\n---\n# ${title}\n\n`;

export const count = (text: string): number => words(text).length;

/** The lines "- **name:** words" of one entry. The first of a name counts. */
export function fieldsOf(lines: string[]): Record<string, string> {
  const found = lines.flatMap((line) => { const m = /^- \*\*([^:*]+):\*\* ?([^\n]*)$/.exec(line); return m ? [[m[1], m[2].trim()] as const] : []; });
  return Object.fromEntries(found.reverse());
}
