/** What the jobs on the card noted of their pictures, and the working folders of older jobs that noted nothing. Read only. */
import { DIR, pages as at } from '../../shared/folders.ts';
import { existsSync } from 'node:fs';
import { open, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Shot } from '../../shared/effort.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { jobKey, readNotes, type Note } from '../model/card-pictures.ts';
import { eye, type Eye } from './right-now-disk.ts';

const FIRST = 8_000_000;
const DAYS = 2 * 86_400_000;

interface Held { at: number; rest: Buffer; last: Map<string, Note>; jobs: Map<string, Note[]>; busy?: Promise<void> }
const pages = new Map<string, Held>();

async function readOn(full: string, h: Held): Promise<void> {
  const file = await open(full, 'r').catch(() => undefined);
  if (!file) return;
  try {
    const { size } = await file.stat();
    if (size < h.at) Object.assign(h, { at: 0, rest: Buffer.alloc(0), last: new Map() });
    if (size === h.at) return;
    const from = h.at || Math.max(0, size - FIRST);
    const got = Buffer.alloc(size - from);
    const { bytesRead } = await file.read(got, 0, got.length, from);
    const all = Buffer.concat([h.rest, got.subarray(0, bytesRead)]);
    const end = all.lastIndexOf(10) + 1;       // a line half written waits for its end
    h.at = from + bytesRead;
    h.rest = all.subarray(end);
    // a path that was written again belongs to the job that wrote it last
    for (const n of readNotes(all.subarray(0, end).toString('utf8'))) h.last.set(n.path, n);
    const old = Date.now() - DAYS;
    for (const [path, n] of h.last) if (n.ts < old) h.last.delete(path);
    h.jobs = new Map();
    for (const n of h.last.values()) { const key = jobKey(n.who, n.what); h.jobs.set(key, [...(h.jobs.get(key) ?? []), n]); }
  } finally { await file.close(); }
}

/** The notes of the last two days by job. Only what was added since the last look is read. */
export async function cardNotes(root: string): Promise<Map<string, Note[]>> {
  const h: Held = pages.get(root) ?? { at: 0, rest: Buffer.alloc(0), last: new Map(), jobs: new Map() };
  pages.set(root, h);
  await (h.busy ??= readOn(join(root, at.queue, 'made.jsonl'), h).catch(() => undefined).finally(() => { h.busy = undefined; }));
  return h.jobs;
}

export const there = (root: string, path: string): boolean => existsSync(join(root, path));

const eyes = new Map<string, Eye>();
/** The names of the working folders, `CACHE/_name`, without their sign. What lies beside them in the cache is never listed. */
export async function workFolders(root: string): Promise<string[]> {
  const all = await readdir(join(root, DIR.cache), { withFileTypes: true }).catch(() => []);
  return all.filter((e) => e.isDirectory() && e.name.startsWith('_')).map((e) => e.name.slice(1));
}
export async function workFiles(root: string, folders: string[]): Promise<Shot[]> {
  return (await Promise.all(folders.map(async (name): Promise<Shot[]> => {
    const key = `${root}|${name}`;
    const look = eyes.get(key) ?? eye(root, [`${DIR.cache}/_${name}`]);
    eyes.set(key, look);
    const inside = await look.look();
    return inside.flatMap((rel) => look.files(rel).flatMap((f) => { const kind = kindOf(f.name); return kind && kind !== 'audio' && f.size ? [{ path: `${rel}/${f.name}`, mtime: f.mtime, kind }] : []; }));
  }))).flat();
}
