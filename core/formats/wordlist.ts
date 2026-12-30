/** The production's own words (docs/formats/words.md): its things with their other names, and the signs of trouble. Pure. */
import { cells, stripOf, strip, unix } from './text.ts';

/** `names`: its own name first, then what it is also called. `see`: other things. `first`: pages to open, the best first. */
export interface Thing { name: string; names: string[]; see: string[]; first: string[] }
export interface Sign { seen: string; cause: string; first: string[] }

const listed = (cell: string) => cell.split(',').map((x) => stripOf(x, ' `')).filter(Boolean);

export function readWords(page: string): { things: Thing[]; signs: Sign[] } {
  const [things, signs]: [Thing[], Sign[]] = [[], []];
  let table = '';
  for (const line of unix(page).split('\n')) {
    if (line.startsWith('## ')) table = strip(line.slice(3));
    if (!line.startsWith('|') || /^[|\-: ]*$/.test(line)) continue;
    const c = cells(line);
    if (c[0] === 'thing' || c[0] === 'what you see') continue;
    if (table === 'Things' && c.length === 4) things.push({ name: c[0], names: [c[0], ...listed(c[1])], see: listed(c[2]), first: listed(c[3]) });
    if (table === 'Signs' && c.length === 3) signs.push({ seen: c[0], cause: c[1], first: listed(c[2]) });
  }
  return { things, signs };
}
