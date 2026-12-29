/** One page, to be read: its words, where its links lead, and the pages it stands among. */
import { DIR, isIn, short } from '../../shared/folders.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { mtime, read, servable } from '../read/studio-disk.ts';
import { craftOf } from './craft.ts';
import { deptOf } from './house.ts';
import { leavesOf } from './leaves.ts';
import { linksOf } from './said.ts';
import { chaptersOf, line } from './research.ts';
import type { Among, Page, PageLine, PartId, Shelf } from './shapes.ts';
import { seenFirst, shelfOf, shelvesOf } from './shelves.ts';
import { toolsOf } from './tools.ts';
import { headOf } from './words.ts';

/** The doors of the departments send these and no other pages, whatever else the studio may send. */
const mine = (path: string) => [DIR.departments, DIR.stock, DIR.knowledge].some((at) => isIn(path, at));

const bare = ({ path, title, picture }: PageLine): PageLine => ({ path, title, ...(picture ? { picture } : {}) });
/** What one goes through page by page, in the order it is seen on its shelf; one page alone is no walk. */
const walk = (name: string, shelves: Shelf[]): Among | undefined => {
  const some = shelves.map((s) => ({ name: s.name, pages: seenFirst(s.pages).map(bare) })).filter((s) => s.pages.length);
  return some.reduce((n, s) => n + s.pages.length, 0) > 1 ? { name, shelves: some } : undefined;
};
const CRAFT: Partial<Record<string, string>> = { handbook: 'Handbook', techniques: 'Techniques', masters: 'Masters' };

/** A part of a department is gone through whole, in the order it stands in; of research the chapter. */
async function amongOf(root: string, path: string, of?: string): Promise<Among | undefined> {
  const [place, id, part] = short(path).split('/');
  const holds = (s: Shelf) => s.pages.some((p) => p.path === path);
  const chapter = (all: Shelf[]) => { const at = all.find(holds); return at && walk(at.name, [{ ...at, name: '' }]); };
  if (place === 'knowledge' && part) return chapter(chaptersOf((await leavesOf(root, `${DIR.knowledge}/${id}`)).map(line)));
  const kills = `${DIR.departments}/${id}/kills`;
  if (place === 'departments' && part === 'kills') return chapter(shelvesOf((await leavesOf(root, kills)).map(line), kills));
  const d = deptOf(root, place === 'departments' ? id : of ?? '');
  if (!d) return;
  if (place === 'departments' && CRAFT[part]) return walk(CRAFT[part], (await shelfOf(root, d, part as PartId)).shelves);
  if (place !== 'stock' && part !== 'checks') return;
  const tools = toolsOf(root, d).map((s) => ({ name: s.name, pages: s.tools.flatMap((t) => (t.path ? [{ path: t.path, title: t.name, picture: t.picture }] : [])) }));
  return tools.some(holds) ? walk('Tools', tools) : undefined;
}

/** `of`: the department one is in, where the page lies on a shelf of all. */
export async function pageOf(root: string, path: string, of?: string): Promise<Page | undefined> {
  if (!mine(path) || !servable(root, path)) return;
  const raw = read(root, path);
  if (raw === undefined) return;
  const { title, what, text } = headOf(raw, path);
  const proof = path.startsWith(`${DIR.stock}/`) ? path.replace(/[^/]*$/, 'proof.png') : undefined;
  const [among, craft] = await Promise.all([amongOf(root, path, of), craftOf(root, path)]);
  return {
    path, title, what, text, links: linksOf(root, text, path), mtime: mtime(root, path),
    ...(proof && existsSync(join(root, proof)) ? { picture: { path: proof, mtime: mtime(root, proof) } } : {}),
    ...(among ? { among } : {}), ...(craft ? { craft } : {}),
  };
}
