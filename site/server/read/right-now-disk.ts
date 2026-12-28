/**
 * What lies in the folders the crew writes to. A folder is listed again only when something came or went in it, so a
 * look costs one question for each folder and not one for each file. Nothing is watched while nobody asks, and nothing
 * here keeps the server from its other visitors.
 */
import { DIR } from '../../shared/folders.ts';
import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Pic } from '../../shared/right-now.ts';

const SKIP = /^(__pycache__|node_modules|old|\.git|before-.*|.*-old)$/;
const IMAGE = /\.(png|jpe?g|webp)$/i;

export interface Stood { name: string; mtime: number; size: number }
interface Folder { mtime: number; asked: number; folders: string[]; files: Map<string, Stood> }

/** The end of a picture stands: PNG and JPEG both close with bytes of their own. A picture half written has none. */
export function closes(tail: Uint8Array, name: string): boolean {
  if (/\.png$/i.test(name)) return Buffer.from(tail).includes('IEND');
  if (/\.jpe?g$/i.test(name)) return tail.length >= 2 && tail[tail.length - 2] === 0xff && tail[tail.length - 1] === 0xd9;
  return true;
}

/** Files written over in their place are asked for again this often, and only in the small folders of makers. */
const AGAIN = 10_000;
const SMALL = 40;
/** A file this young may still be written, or be written over. */
const YOUNG = 3 * 3_600_000;

/** `places`: where it looks, where those are not the crew's own. */
export function eye(root: string, places = [DIR.areas, DIR.output, DIR.stock]) {
  const held = new Map<string, Folder>();
  /** pictures seen to be written to their end, by path and hour */
  const ended = new Set<string>();
  let asked = 0;
  const stood = async (rel: string, name: string): Promise<Stood | undefined> => {
    try { const s = await stat(join(root, rel, name)); return { name, mtime: Math.round(s.mtimeMs), size: s.size }; } catch { return; }
  };
  async function list(rel: string, mtime: number, before?: Folder): Promise<Folder> {
    const f: Folder = { mtime, asked: Date.now(), folders: [], files: new Map() };
    const names: string[] = [];
    for (const e of await readdir(join(root, rel), { withFileTypes: true })) {
      if (!e.isDirectory()) names.push(e.name);
      else if (!SKIP.test(e.name)) f.folders.push(e.name);
    }
    for (const file of await Promise.all(names.map((n) => before?.files.get(n) ?? stood(rel, n)))) if (file) f.files.set(file.name, file);
    return f;
  }
  async function visit(rel: string): Promise<string[]> {
    try {
      const { mtimeMs } = await stat(join(root, rel));
      let f = held.get(rel);
      if (f?.mtime !== mtimeMs) held.set(rel, (f = await list(rel, mtimeMs, f)));
      return [rel, ...(await Promise.all(f.folders.map((d) => visit(`${rel}/${d}`)))).flat()];
    } catch { held.delete(rel); return []; }
  }
  async function fresh(rel: string, name: string): Promise<Stood | undefined> {
    const now = await stood(rel, name);
    if (now) held.get(rel)?.files.set(name, now); else held.get(rel)?.files.delete(name);
    return now;
  }
  async function whole(rel: string, f: Stood): Promise<boolean> {
    const key = `${rel}/${f.name}|${f.mtime}`;
    if (ended.has(key)) return true;
    try {
      const file = await open(join(root, rel, f.name), 'r');
      try {
        const { size } = await file.stat();
        const tail = Buffer.alloc(Math.min(16, size));
        await file.read(tail, 0, tail.length, size - tail.length);
        if (!size || !closes(tail, f.name)) return false;
      } finally { await file.close(); }
      if (ended.size > 5000) ended.clear();
      ended.add(key);
      return true;
    } catch { return false; }
  }
  const files = (rel: string): Stood[] => [...(held.get(rel)?.files.values() ?? [])];
  const images = (rel: string): Stood[] => files(rel).filter((f) => IMAGE.test(f.name));
  return {
    /** every folder there is now, as paths from the film's folder */
    look: async (): Promise<string[]> => (await Promise.all(places.map(visit))).flat(),
    files,
    images,
    /** Asks again for the files of small folders: a page saved again changes nothing in its folder. */
    async freshen(rels: string[]): Promise<void> {
      await Promise.all(rels.map(async (rel) => {
        const f = held.get(rel);
        if (!f || f.files.size > SMALL || Date.now() - f.asked < AGAIN) return;
        f.asked = Date.now();
        await Promise.all([...f.files.keys()].map((n) => fresh(rel, n)));
      }));
    },
    /** Asks again for every young file, and for those that were empty when they were first seen: a file that is written to its end changes nothing in its folder. */
    async recent(): Promise<void> {
      const now = Date.now();
      if (now - asked < AGAIN) return;
      asked = now;
      await Promise.all([...held].flatMap(([rel, f]) => [...f.files.values()].filter((s) => !s.size || now - s.mtime < YOUNG).map((s) => fresh(rel, s.name))));
    },
    /** the newest picture that is written to its end */
    async newest(rels: string[]): Promise<Pic | undefined> {
      const all = rels.flatMap((rel) => images(rel).map((f) => ({ rel, f }))).sort((a, b) => b.f.mtime - a.f.mtime);
      for (const { rel, f } of all.slice(0, 6)) {
        const now = await fresh(rel, f.name);
        if (now && await whole(rel, now)) return { path: `${rel}/${f.name}`, mtime: now.mtime };
      }
    },
  };
}
export type Eye = ReturnType<typeof eye>;
