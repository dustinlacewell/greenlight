/** The way through an area, and the order of the areas (docs/formats/areas-and-pieces.md). Pure. */
import { frontMatter } from './pages.ts';
import { pattern } from './patterns.ts';
import { capital, strip, type Read } from './text.ts';
import { STATES, type ShotState } from './timeline.ts';

/** `written`: the word for the state as the page has it, where that is not exactly one of the states. */
export interface Piece { piece: string; name: string; seconds: number; state: ShotState; happens: string; written?: string }
export const HEADINGS = ['piece', 'name', 'seconds', 'state', 'what happens'];

/** Lines "1. AREA: one sentence" of vision/the-work.md, in the order of the film. */
export function areaOrder(theWork: string): { area: string; sentence: string }[] {
  return frontMatter(theWork).body.split('\n').flatMap((line) => {
    const m = /^\d+\.[ \t]+`?([a-z0-9][a-z0-9-]*)`?[ \t]*:[ \t]*([^\n]*)$/.exec(line);
    return m ? [{ area: m[1], sentence: m[2].trim() }] : [];
  });
}

/** The page with only this area and its two neighbours out of the order of the film. An area that does not stand there changes nothing. */
export function aroundArea(theWork: string, area: string): string {
  const order = areaOrder(theWork);
  const at = order.findIndex((a) => a.area === area);
  if (at < 0) return theWork;
  const near = order.slice(Math.max(0, at - 1), at + 2).map((a) => a.area);
  return theWork.split('\n').filter((line) => areaOrder(line).every((a) => near.includes(a.area))).join('\n');
}

const AREAS = '## The areas';
/** The page with one more area, after the last one; where there is none yet, below their heading, and where that is missing, too, at the end. */
export function withArea(theWork: string, area: string, sentence: string): string {
  const lines = theWork.replace(/\n+$/, '').split('\n');
  const line = `${areaOrder(theWork).length + 1}. ${area}: ${sentence}`;
  const last = lines.findLastIndex((l) => areaOrder(l).length);
  if (last >= 0) return `${[...lines.slice(0, last + 1), line, ...lines.slice(last + 1)].join('\n')}\n`;
  const heading = lines.findIndex((l) => l.startsWith(AREAS));
  if (heading < 0) return `${lines.join('\n')}\n\n${AREAS}, in the order of the film\n\n${line}\n`;
  const next = lines.findIndex((l, k) => k > heading && l.startsWith('#'));
  const [above, below] = next < 0 ? [lines, []] : [lines.slice(0, next), lines.slice(next)];
  return `${above.join('\n').replace(/\n+$/, '')}\n\n${line}\n${below.length ? `\n${below.join('\n')}\n` : ''}`;
}

const cells = (line: string): string[] => strip(line).replace(/^\||\|$/g, '').split('|').map((c) => strip(c).replace(/^`|`$/g, ''));

/** The table "| piece | name | seconds | state | what happens |", its columns found by their heads. `page`: how a fault names it. */
export function readWay(text: string, page = 'the-way-through.md'): Read<Piece> & { title: string } {
  const { body } = frontMatter(text);
  const out: Read<Piece> & { title: string } = { items: [], bad: [], title: /^# +([^\n]+)$/m.exec(body)?.[1].trim() ?? '' };
  let heads: string[] | undefined;
  for (const line of body.split('\n')) {
    if (!line.trim().startsWith('|')) { heads = undefined; continue; }
    const row = cells(line);
    if (!heads) { heads = row.map((h) => h.toLowerCase()); continue; }
    if (!heads.includes('piece') || row.every((c) => /^:?-*:?$/.test(c))) continue;
    const said = (name: string) => row[heads!.indexOf(name)] ?? '';
    const piece = said('piece');
    if (!/^[a-z0-9][\w-]*$/i.test(piece)) {
      out.bad.push(`${page}: a row is not in its shape: ${line.slice(0, 60)}`);
      continue;
    }
    if (out.items.some((p) => p.piece === piece)) continue;
    const written = said('state');
    const state = STATES.find((s) => s === written.toLowerCase()) ?? 'planned';
    out.items.push({ piece, name: said('name'), seconds: Math.max(0, Number.parseFloat(said('seconds')) || 0), state, happens: said('what happens'), ...(state === written ? {} : { written }) });
  }
  return out;
}
export const pieces = (page: string): Piece[] => readWay(page).items;

export const pieceLine = (p: Piece): string => `| ${p.piece} | ${p.name} | ${p.seconds} | ${p.state} | ${p.happens} |`;
/** The page with one more row at the end of its table. Nothing: it has no table. */
export function withPiece(page: string, piece: Piece): string | undefined {
  const lines = page.split('\n');
  const row = (line = '') => line.trimStart().startsWith('|');
  const head = lines.findIndex((line) => row(line) && cells(line).map((c) => c.toLowerCase()).join('|') === HEADINGS.join('|'));
  if (head < 0) return undefined;
  let end = head;
  while (row(lines[end + 1])) end++;
  return [...lines.slice(0, end + 1), pieceLine(piece), ...lines.slice(end + 1)].join('\n');
}

/** `a/b/c`: a/b and a/b/c. A place below a piece belongs to the piece. */
export function piecesAbove(where: string): string[] {
  const parts = where.split('/');
  return parts.slice(1).map((_, k) => parts.slice(0, k + 2).join('/'));
}

const NUMBER = pattern(String.raw`^[\d-]+(?=[-_ ])`);
/** What a piece is called where no page names it: `02-first-boat` is `First boat`. */
export function plainName(folder: string): string {
  const words = strip(folder.replace(NUMBER, '').replace(/[-_]+/g, ' ')) || folder;
  return words.slice(0, 1).toUpperCase() + words.slice(1);
}
/** What it is called when it is laid down: `first-boat` is `First boat`. */
export const titleOf = (name: string): string => capital(name.replaceAll('-', ' '));
