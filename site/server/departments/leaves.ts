/** All pages of a folder, held in memory with their titles and words, so that lists and search open no file. */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { keeper } from './keep.ts';
import type { Leaf } from './search.ts';
import { headOf } from './words.ts';

const AT_ONCE = 32;
/** So many at once, that neither the disk nor another asker waits long. */
async function each<A, B>(all: A[], make: (one: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < all.length; i += AT_ONCE) out.push(...await Promise.all(all.slice(i, i + AT_ONCE).map(make)));
  return out;
}

async function pagesUnder(root: string, folder: string): Promise<string[]> {
  const entries = await readdir(join(root, folder), { recursive: true, withFileTypes: true }).catch(() => []);
  const home = join(root, folder).length;
  return entries.filter((e) => e.isFile() && /\.md$/i.test(e.name))
    .map((e) => `${folder}${join(e.parentPath, e.name).slice(home).replaceAll('\\', '/')}`).sort();
}

const known = new Map<string, Leaf>();
async function leafOf(root: string, path: string): Promise<Leaf | undefined> {
  try {
    const full = join(root, path);
    const s = await stat(full);
    const have = known.get(full);
    if (have?.mtime === Math.round(s.mtimeMs)) return have;
    if (s.size > 1_000_000) return;
    const { title, what, text } = headOf(await readFile(full, 'utf8'), path);
    const leaf: Leaf = { path, title, what, low: `${title}\n${what ?? ''}\n${text}`.toLowerCase(), mtime: Math.round(s.mtimeMs) };
    known.set(full, leaf);
    return leaf;
  } catch { return; }
}

const kept = keeper<Leaf[]>(30_000);
export const leavesOf = (root: string, folder: string): Promise<Leaf[]> => kept(`${root}|${folder}`, async () =>
  (await each(await pagesUnder(root, folder), (path) => leafOf(root, path))).filter((l): l is Leaf => !!l));

export const leavesIn = async (root: string, folders: string[]): Promise<Leaf[]> =>
  (await Promise.all([...new Set(folders)].map((f) => leavesOf(root, f)))).flat();
