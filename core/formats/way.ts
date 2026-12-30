/** The way through an area, and the order of the areas (docs/formats/areas-and-pieces.md). Pure. */
import { frontMatter } from './pages.ts';
import { pattern } from './patterns.ts';
import { capital, strip, type Read } from './text.ts';
import { STATES, type ShotState } from './timeline.ts';

export interface Piece { piece: string; name: string; seconds: number; state: ShotState; happens: string }
export const HEADINGS = ['piece', 'name', 'seconds', 'state', 'what happens'];

/** Lines "1. AREA: one sentence" of vision/the-work.md, in the order of the film. */
export function areaOrder(theWork: string): { area: string; sentence: string }[] {
  return frontMatter(theWork).body.split('\n').flatMap((line) => {
    const m = /^\d+\.[ \t]+`?([a-z0-9][a-z0-9-]*)`?[ \t]*:[ \t]*([^\n]*)$/.exec(line);
    return m ? [{ area: m[1], sentence: m[2].trim() }] : [];
  });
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
    const state = said('state').toLowerCase() as ShotState;
    out.items.push({ piece, name: said('name'), seconds: Math.max(0, Number.parseFloat(said('seconds')) || 0), state: STATES.includes(state) ? state : 'planned', happens: said('what happens') });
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
