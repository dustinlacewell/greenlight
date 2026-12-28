/** A field's thesis page: its claim, what a stranger would see, and where the field stands in the film. Pure. */
import { table } from '../model/made-words.ts';
import type { Seven, Thesis } from './studio-shapes.ts';

/** The text under the second-level heading whose words match: found by its words, never by its number. */
function under(body: string, title: RegExp): string {
  const parts = body.split(/^## /m);
  return parts.slice(1).find((p) => title.test(p.split('\n', 1)[0])) ?? '';
}

export function thesisOf(body: string): Pick<Thesis, 'claim' | 'seen'> {
  const text = body.replace(/\r\n?/g, '\n');
  const claim = claimOf(under(text, /the thesis/i));
  const seen = [...under(text, /knows nothing/i).matchAll(/^- +(.+(?:\n {2,}.+)*)$/gm)].map((m) => {
    const line = m[1].replace(/\s+/g, ' ').replace(/`/g, '');
    const bold = /^\*\*(.+?)\*\*\s*/.exec(line);
    return { bold: bold?.[1] ?? '', rest: (bold ? line.slice(bold[0].length) : line).replace(/\*\*/g, '') };
  });
  return { claim, seen };
}

/** The claim is the bold sentence; a writer who set none in bold put it first. */
function claimOf(section: string): string {
  const said = section.split('\n').slice(1).join('\n').trim();
  return (/\*\*([\s\S]+?)\*\*/.exec(said)?.[1] ?? said.split(/\n\s*\n/)[0]).replace(/\s+/g, ' ').trim();
}

/** The page across the fields: its table of answers, one row for each hall, and its claim. `fields`: the folders there are. */
export function sevenOf(body: string, fields: string[]): Seven {
  const text = body.replace(/\r\n?/g, '\n');
  const [head = [], ...rows] = table(under(text, /answers/i));
  const bare = (cell: string) => cell.replace(/\*\*|`/g, '').trim();
  return {
    title: /^# +(.+)$/m.exec(text)?.[1].trim() ?? 'The whole',
    columns: head.slice(1).map(bare),
    halls: rows.filter((r) => r.length === head.length).map(([first, ...cells]) => {
      const name = bare(first);
      return { name, field: fields.find((f) => f.split('-')[0] === name.toLowerCase()), cells: cells.map(bare) };
    }),
    claim: claimOf(under(text, /claim/i)),
  };
}

export interface FilmPlaces { id: string; scenes: { id: string; domain: string }[] }

/** Where the field comes in the film: the scene that carries its name, else the part of the film that does. */
export function placeInFilm(field: string, film: FilmPlaces[]): number {
  const is = (name: string) => field === name || field.startsWith(`${name}-`);
  const scenes = film.flatMap((s) => s.scenes);
  const scene = scenes.findIndex((c) => is(c.id));
  if (scene >= 0) return scene;
  const section = film.findIndex((s) => is(s.id));
  if (section >= 0) return film.slice(0, section).reduce((n, s) => n + s.scenes.length, 0);
  return scenes.length;
}
