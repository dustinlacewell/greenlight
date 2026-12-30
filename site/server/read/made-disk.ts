/**
 * The disk, for "Made how": the pictures of a folder by the clock, and a sheet cut into its stills. It reads only under
 * the folders named here. A sheet is read once for each time it is written.
 */
import { cacheRoot } from '../media/cache-root.ts';
import { DIR } from '../../shared/folders.ts';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inside } from '../base/inside.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { cut, CUT, type Grid } from '../model/made-sheet.ts';
import type { MadePic } from '../model/made-types.ts';
import { dailiesBeside, olderBeside } from './beside.ts';
import { list, mtime, roots } from './studio-disk.ts';

/** What the studio may read, and the places more that hold the works' pictures and their words. */
const madeRoots = (): string[] => [...roots(), DIR.output, DIR.verdicts, ...olderBeside(), ...dailiesBeside()];

const within = (rel: string) => !rel.split('/').includes('..') && madeRoots().some((r) => rel === r || rel.startsWith(`${r}/`));

export const dirs = (root: string, rel: string): string[] => (within(rel) ? list(root, rel).folders : []);

/** The full path of a file that may be read here; a link that leads out of the film is refused. */
export function real(root: string, rel: string): string | undefined {
  return within(rel) ? inside(root, rel) : undefined;
}

/** The pictures, films and sounds that lie in one folder itself, oldest first. */
export function media(root: string, rel: string): MadePic[] {
  if (!within(rel)) return [];
  return list(root, rel).files.filter((f) => kindOf(f) && !/^dbg/i.test(f) && real(root, `${rel}/${f}`)).map((f) => {
    const path = `${rel}/${f}`;
    const kind = kindOf(f);
    return { path, mtime: mtime(root, path), ...(kind === 'video' ? { film: true } : {}), ...(kind === 'audio' ? { sound: true } : {}) };
  }).sort((a, b) => a.mtime - b.mtime);
}

export const pic = (root: string, rel: string): MadePic | undefined =>
  inside(root, rel) && kindOf(rel)
    ? { path: rel, mtime: mtime(root, rel), ...(kindOf(rel) === 'video' ? { film: true } : {}) } : undefined;

/** The grey dots of a picture, as ffmpeg writes a PGM: "P5\n<w> <h>\n255\n" and then one byte for each. */
function grey(full: string): Promise<{ data: Uint8Array; w: number; h: number } | undefined> {
  return new Promise((done) => {
    execFile('ffmpeg', ['-nostdin', '-v', 'error', '-i', full, '-frames:v', '1', '-vf', 'format=gray', '-threads', '1',
      '-f', 'image2pipe', '-c:v', 'pgm', 'pipe:1'], { windowsHide: true, encoding: 'buffer', maxBuffer: 64_000_000, timeout: 30_000 },
    (error, out) => {
      const bytes = out as Buffer;
      const head = error ? null : /^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(bytes.subarray(0, 40).toString('latin1'));
      if (!head) return done(undefined);
      const [all, w, h] = head;
      done({ data: bytes.subarray(all.length), w: +w, h: +h });
    });
  });
}

/** How wide and high a picture is, from the head of a PNG or JPEG: no ffmpeg for that. Pure. */
export function sizeIn(head: Buffer): { w: number; h: number } | undefined {
  if (head.length >= 24 && head.toString('latin1', 12, 16) === 'IHDR') return { w: head.readUInt32BE(16), h: head.readUInt32BE(20) };
  if (head[0] !== 0xff || head[1] !== 0xd8) return;
  for (let i = 2; i + 9 < head.length && head[i] === 0xff; i += 2 + head.readUInt16BE(i + 2)) {
    if (head[i + 1] >= 0xc0 && head[i + 1] <= 0xc3) return { w: head.readUInt16BE(i + 7), h: head.readUInt16BE(i + 5) };
  }
}

export function size(root: string, rel: string): { w: number; h: number } | undefined {
  const full = real(root, rel);
  return full ? sizeOf(full) : undefined;
}

export function sizeOf(full: string): { w: number; h: number } | undefined {
  let file: number | undefined;
  try {
    file = openSync(full, 'r');
    const head = Buffer.alloc(65_536);
    return sizeIn(head.subarray(0, readSync(file, head, 0, head.length, 0)));
  } catch {
    return;
  } finally {
    if (file !== undefined) closeSync(file);
  }
}

/** Where the cuts are kept, beside the small pictures: a sheet is read once, also over a new start of the server. */
const grids = new Map<string, Promise<Grid | undefined>>();
const AT_ONCE = 3;
let running = 0;
const waiting: (() => void)[] = [];

async function inTurn<T>(job: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

async function cutOf(full: string, kept: string): Promise<Grid | undefined> {
  try { return JSON.parse(readFileSync(kept, 'utf8')) as Grid; } catch { /* not cut yet */ }
  const g = await inTurn(() => grey(full));
  if (!g) return;
  const made = cut(g.data, g.w, g.h);
  try {
    mkdirSync(dirname(kept), { recursive: true });
    writeFileSync(kept, JSON.stringify(made));
  } catch { /* cut again next time */ }
  return made;
}

/** How a picture is cut into its stills. */
export function grid(root: string, rel: string): Promise<Grid | undefined> {
  const full = real(root, rel);
  if (!full || kindOf(rel) !== 'image') return Promise.resolve(undefined);
  const s = statSync(full);
  const name = createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}|${CUT}`).digest('hex').slice(0, 20);
  let have = grids.get(name);
  if (!have) {
    const next = cutOf(full, join(cacheRoot(root), 'cuts', `${name}.json`)).catch(() => undefined);
    grids.set(name, (have = next));
    void next.then((v) => { if (!v) grids.delete(name); });
  }
  return have;
}

const known = new Map<string, Grid>();
/** Nobody waits longer than this for a sheet to be cut: the cutting goes on, and the next reading has it. */
const PATIENCE = 2500;
const soon = <T>(job: Promise<T>): Promise<T | 'late'> =>
  new Promise((done) => {
    const clock = setTimeout(() => done('late'), PATIENCE);
    void job.then((v) => { clearTimeout(clock); done(v); });
  });

const asStills = (p: MadePic, g: Grid): MadePic[][] =>
  g.rows.length === 1 && g.rows[0].length === 1 ? [[p]] : g.rows.map((row) => row.map((c) => ({ ...p, cell: { ...c, of: { w: g.w, h: g.h } } })));

const keyOf = (root: string, p: MadePic) => `${root}|${p.path}|${p.mtime}`;

/** Sheets that could not be read: they stand whole, and are not asked for again. */
const unread = new Set<string>();

const cutting = (root: string, p: MadePic): Promise<Grid | undefined> => grid(root, p.path).then((g) => {
  if (g) known.set(keyOf(root, p), g);
  else unread.add(keyOf(root, p));
  return g;
});

/** One still of a sheet if its cuts are known; else the whole, and the sheet is cut meanwhile. */
export function stillIfKnown(root: string, p: MadePic, pick: (stills: MadePic[]) => MadePic): MadePic {
  const g = known.get(keyOf(root, p));
  if (g) return pick(asStills(p, g).flat());
  if (unread.has(keyOf(root, p))) return p;
  void cutting(root, p);
  return { ...p, rough: true };
}

/** The rows of stills of a sheet, each still a picture of its own. A picture that is no sheet is one still. */
export async function stills(root: string, p: MadePic): Promise<{ wide: number; rows: MadePic[][] }> {
  const g = known.get(keyOf(root, p)) ?? await soon(cutting(root, p));
  if (g === 'late') return { wide: 0, rows: [[{ ...p, rough: true }]] };
  return g ? { wide: g.w, rows: asStills(p, g) } : { wide: 0, rows: [[p]] };
}
