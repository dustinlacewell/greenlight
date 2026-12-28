/** The search: over a department's own pages and all its research, or over everything. */
import { DIR, short } from '../../shared/folders.ts';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { depts, fieldsOf, ownFolders, researchFolders, type Dept } from './house.ts';
import { leavesIn } from './leaves.ts';
import { find, sentence, wordsOf, type Leaf } from './search.ts';
import type { Hit, Hits } from './shapes.ts';
import { cut, headOf, nameOf } from './words.ts';

const SHOWN = 30;

/** "Research: ocean, floor" or "Sound, handbook", in the names the pages use. Pure. */
export function placeOf(path: string): string {
  const parts = short(path).split('/').slice(0, -1);
  if (parts[0] === 'knowledge') return [parts[1], ...parts.slice(2).filter((p) => !/^[ab]$/.test(p)).slice(0, 1)].map(nameOf).join(' · ');
  if (parts[0] === 'stock') return `Tools · ${nameOf(parts[1])}`;
  return [nameOf(parts[1]), ...(parts[2] ? [nameOf(parts[2])] : [])].join(' · ');
}

const hit = (root: string, words: string[]) => async (leaf: Leaf): Promise<Hit> => {
  const { text, what } = headOf(await readFile(join(root, leaf.path), 'utf8').catch(() => ''), leaf.path);
  return { path: leaf.path, title: cut(leaf.title, 140), place: placeOf(leaf.path), found: sentence(`${what ?? ''}\n\n${text}`, words) };
};

export async function hitsOf(root: string, asked: string, d?: Dept): Promise<Hits> {
  const words = wordsOf(asked);
  if (!words.length || words.join('').length < 2) return { words, own: [], research: [], ownAll: 0, researchAll: 0 };
  const [own, research] = await Promise.all([
    leavesIn(root, d ? ownFolders(d) : [...depts(root).map((x) => `${DIR.departments}/${x.id}`), DIR.stock]),
    leavesIn(root, d ? researchFolders(d) : fieldsOf(root).map((f) => `${DIR.knowledge}/${f}`)),
  ]);
  const [mine, dug] = [find(own, words), find(research, words)];
  const show = (leaves: Leaf[]) => Promise.all(leaves.slice(0, SHOWN).map(hit(root, words)));
  return { words, own: await show(mine), research: await show(dug), ownAll: mine.length, researchAll: dug.length };
}
