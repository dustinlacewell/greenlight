/**
 * The folder of dailies (`site.dailies`): films put out to be shown, all in one place, whatever piece they are of. A film
 * is tied to its piece by its name, "harbour-first-boat-3.mp4", or by a page of the piece that names it.
 */
import { DIR, olderFolders } from '../../shared/folders.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { production } from '../production.ts';
import { holds } from './made-shot.ts';
import { list, read } from './studio-disk.ts';

/** One that a film may be of. `area` and `piece` are the words its name begins with; `pages`: what the crew wrote on it. */
export interface Called { id: string; area: string; piece: string; pages: () => string; /** what is its own already */ where: string[] }

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "harbour-boat-2.mp4", "harbour-wet-boats-1.mp4": other words may stand between the area and the piece. */
const byName = (c: Called, name: string): boolean => new RegExp(`^${escaped(c.area)}-(.+-)?${escaped(c.piece)}s?[-.]`, 'i').test(name);

/** Which of the films in `folder` belong to each. One that a piece holds already is nobody else's. Pure. */
export function tie(folder: string, names: string[], all: Called[]): Map<string, string[]> {
  const out = new Map<string, string[]>(all.map((c) => [c.id, []]));
  for (const name of names.filter((n) => kindOf(n))) {
    const path = `${folder}/${name}`;
    const owners = all.filter((c) => c.where.some((w) => holds(w, path)));
    const called = all.filter((c) => byName(c, name));
    // "harbour-first-boat-1" is of the piece "first-boat", and not of "boat".
    const own = called.filter((c) => !called.some((d) => d.area === c.area && d.piece.endsWith(`-${c.piece}`)));
    for (const c of owners.length ? owners : all.filter((x) => own.includes(x) || x.pages().includes(path))) out.get(c.id)!.push(path);
  }
  return out;
}

const pagesIn = (root: string, folder: string): string =>
  list(root, folder).files.filter((f) => f.endsWith('.md')).map((f) => read(root, `${folder}/${f}`) ?? '').join('\n');
/** What the crew wrote on a piece, in the areas and in the older folders. */
const pagesOf = (root: string, area: string, piece: string): string =>
  [DIR.areas, ...olderFolders()].map((home) => pagesIn(root, `${home}/${area}/${piece}`)).join('\n');

interface Piece { id: string; where: string[] }
interface Area { id: string; domain: string; shelf: string[]; shots: Piece[] }

/** The dailies of each piece of these areas; an empty list for each where the production has no such folder. */
export function dailiesOf(root: string, areas: Area[]): Map<string, string[]> {
  const folder = production.extras.dailies;
  if (!folder) return new Map();
  const names = list(root, folder).files;
  const pieces = areas.flatMap((a) => a.shots.map((s): Called => {
    const piece = s.id.slice(s.id.lastIndexOf('/') + 1);
    let pages: string | undefined;
    return { id: s.id, area: a.domain, piece, where: s.where, pages: () => (pages ??= pagesOf(root, a.id, piece)) };
  }));
  const shelved = areas.flatMap((a) => a.shelf);
  return tie(folder, names.filter((n) => !shelved.some((w) => holds(w, `${folder}/${n}`))), pieces);
}
