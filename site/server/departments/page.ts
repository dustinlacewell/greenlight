/** One page, to be read: its words, where its links lead, and the pages it stands among. */
import { DIR, isIn } from '../../shared/folders.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { mtime, read, servable } from '../read/studio-disk.ts';
import { craftOf } from './craft.ts';
import { leavesOf } from './leaves.ts';
import { linksOf } from './said.ts';
import { chaptersOf, line } from './research.ts';
import type { Page, Shelf } from './shapes.ts';
import { shelvesOf } from './shelves.ts';
import { headOf } from './words.ts';

/** The doors of the departments send these and no other pages, whatever else the studio may send. */
const mine = (path: string) => [DIR.departments, DIR.stock, DIR.knowledge].some((at) => isIn(path, at));

async function amongOf(root: string, path: string): Promise<Shelf | undefined> {
  const field = new RegExp(`^${DIR.knowledge}/[\\w-]+(?=/)`).exec(path)?.[0];
  const shelf = new RegExp(`^${DIR.departments}/[\\w-]+/(handbook|techniques|masters|kills)(?=/)`).exec(path)?.[0];
  if (!field && !shelf) return;
  const pages = (await leavesOf(root, field ?? shelf!)).map(line);
  const found = (field ? chaptersOf(pages) : shelvesOf(pages, shelf!)).find((s) => s.pages.some((p) => p.path === path));
  return found && found.pages.length > 1 ? { name: found.name, pages: found.pages.map(({ path: p, title }) => ({ path: p, title })) } : undefined;
}

export async function pageOf(root: string, path: string): Promise<Page | undefined> {
  if (!mine(path) || !servable(root, path)) return;
  const raw = read(root, path);
  if (raw === undefined) return;
  const { title, what, text } = headOf(raw, path);
  const proof = path.startsWith(`${DIR.stock}/`) ? path.replace(/[^/]*$/, 'proof.png') : undefined;
  const [among, craft] = await Promise.all([amongOf(root, path), craftOf(root, path)]);
  return {
    path, title, what, text, links: linksOf(root, text, path), mtime: mtime(root, path),
    ...(proof && existsSync(join(root, proof)) ? { picture: { path: proof, mtime: mtime(root, proof) } } : {}),
    ...(among ? { among } : {}), ...(craft ? { craft } : {}),
  };
}
