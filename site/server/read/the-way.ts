/** The order of the film as the crew writes it: the areas in vision/the-work.md, the pieces in AREA/the-way-through.md. Pure. */
import type { ShotState } from '../../shared/types.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { type Read } from '../../../core/formats/text.ts';
import { STATES } from './timeline.ts';

export interface Piece { piece: string; name: string; seconds: number; state: ShotState; line: string }

/** Lines "1. AREA: one sentence". */
export function areaOrder(text: string): { area: string; sentence: string }[] {
  return [...frontMatter(text).body.matchAll(/^\d+\.\s+`?([a-z0-9-]+)`?\s*:\s*(.*)$/gm)].map((m) => ({ area: m[1], sentence: m[2].trim() }));
}

const cells = (line: string): string[] => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim().replace(/^`|`$/g, ''));

/** The table "| piece | name | seconds | state | what happens |", its columns found by their heads. */
export function readWay(text: string, page: string): Read<Piece> & { title: string } {
  const { body } = frontMatter(text);
  const out: Read<Piece> & { title: string } = { items: [], bad: [], title: /^# +(.+)$/m.exec(body)?.[1].trim() ?? '' };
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
    out.items.push({ piece, name: said('name'), seconds: Math.max(0, Number.parseFloat(said('seconds')) || 0), state: STATES.includes(state) ? state : 'planned', line: said('what happens') });
  }
  return out;
}
