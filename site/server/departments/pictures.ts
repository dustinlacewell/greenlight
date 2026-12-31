/** The pictures of a department: of its works, of the folders that carry its name, and the proofs of its tools. */
import { DIR, long, outputOf } from '../../shared/folders.ts';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { kindOf } from '../../../core/formats/kinds.ts';
import { files, list, mtime } from '../read/studio-disk.ts';
import type { Dept } from './house.ts';
import type { Pic } from './shapes.ts';

/** Sheets, strips and curves are read by the crew; one still says more to a visitor. */
const FOR_CREW = /(sheet|strip|slices|map|table|truth|curve|chart|plot|spectr|sound|dots|contact|compare|beside|edges|mask|depth|before|after|heat|check|test|kept|-way)/i;
const stem = (path: string) => path.slice(path.lastIndexOf('/') + 1);

const imagesIn = (root: string, folder: string): Pic[] => files(root, folder).filter((f) => kindOf(f) === 'image').map((path) => ({ path, mtime: mtime(root, path) }));
export const picturesUnder = imagesIn;
/** A picture it was given by name, straight in its own folder: `face.png`, `cover.jpg`. */
export function ownPicture(root: string, d: Pick<Dept, 'id'>, name: 'face' | 'cover'): Pic | undefined {
  const folder = `${DIR.departments}/${d.id}`;
  const file = list(root, folder).files.find((f) => kindOf(f) === 'image' && f.replace(/\.[^.]+$/, '') === name);
  return file ? { path: `${folder}/${file}`, mtime: mtime(root, `${folder}/${file}`) } : undefined;
}
const newest = (pics: Pic[]): Pic[] => [...pics].sort((a, b) => b.mtime - a.mtime);

/** Of one work: in its folder, and in the output at the same place. Newest first. */
export const picturesOf = (root: string, path: string): Pic[] =>
  newest([outputOf(path.replace(/\.md$/, '')), ...(/\.md$/.test(path) ? [] : [long(path)])].flatMap((at) => imagesIn(root, at)));

/** One of each folder first, so that one run of frames does not fill the row. */
export function varied(pictures: Pic[], count: number): Pic[] {
  const had = new Map<string, number>();
  return pictures.map((p) => {
    const folder = p.path.slice(0, p.path.lastIndexOf('/'));
    const turn = had.get(folder) ?? 0;
    had.set(folder, turn + 1);
    return { p, turn };
  }).sort((a, b) => a.turn - b.turn).slice(0, count).map((x) => x.p);
}

/** A frame all white or all black takes hardly any room: nothing is to be seen on it. */
const EMPTY = 150_000;
const sizeOf = (root: string, p: Pic): number => { try { return statSync(join(root, p.path)).size; } catch { return 0; } };

/** A run of frames ends in its fade: the fullest frame of the run stands for it. */
function fullest(root: string, p: Pic, all: Pic[]): Pic {
  if (!/^\d+\.\w+$/.test(stem(p.path))) return p;
  const run = p.path.slice(0, -stem(p.path).length);
  return all.filter((o) => o.path.startsWith(run) && /^\d+\.\w+$/.test(o.path.slice(run.length)))
    .map((o) => ({ o, size: sizeOf(root, o) })).reduce((a, b) => (b.size > a.size ? b : a)).o;
}

/** "light" is a folder of "light-and-sky". */
const called = (d: Pick<Dept, 'id' | 'was'>) => new Set([d.id, ...d.was].flatMap((id) => [id, id.split('-')[0]]));
/** The newest picture of each: the still of a work before a page of numbers. `all`: every picture of the areas. */
export function lastPicture(root: string, d: Dept, all: Pic[]): Pic | undefined {
  const names = called(d);
  const works = d.works.map((w) => `${outputOf(w.path.replace(/\.md$/, ''))}/`);
  const mine = all.filter((p) => works.some((w) => p.path.startsWith(w)) || p.path.slice(DIR.output.length + 1).split('/').slice(0, -1).some((part) => names.has(part)));
  const proofs = d.works.filter((w) => w.path.startsWith('stock/')).flatMap((w) => imagesIn(root, long(w.path))).filter((p) => stem(p.path) === 'proof.png');
  const seen = newest([...mine, ...proofs]);
  const last = seen.find((p) => !FOR_CREW.test(stem(p.path)) && sizeOf(root, p) > EMPTY) ?? seen[0];
  return last && fullest(root, last, seen);
}
export const madeInAreas = (root: string): Pic[] => imagesIn(root, DIR.output);
