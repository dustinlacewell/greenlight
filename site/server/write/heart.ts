/** The patron loves a picture, a film or a sound, or takes that back. A copy is laid by, because makers draw over their tries. */
import { pages } from '../../shared/folders.ts';
import { copyFile, mkdir, rename, rm, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, posix } from 'node:path';
import type { HeartRequest } from '../../shared/types.ts';
import { inside } from '../http/safe.ts';
import { hashOf } from '../media/hash.ts';
import { kindOf } from '../media/kinds.ts';
import { given, parseHearts, taken, type HeartRow } from '../read/hearts.ts';
import { writeWhole } from './atomic.ts';
import { clockText } from './notes.ts';
import { Refused } from './ops.ts';

/** A larger file gets its heart without a copy. */
const MOST = 60 * 1024 * 1024;

/** What was taken back while the server runs: a second tap on a copy gives the same heart again, with its own file. */
const back = new Map<string, HeartRow>();

function read(root: string): HeartRow[] {
  let text = '';
  try { text = readFileSync(join(root, pages.hearts), 'utf8'); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
  try { return parseHearts(text); } catch { throw new Refused('the list of hearts is broken, so nothing was changed'); }
}

/** Only a path inside of the film, written in one way. */
function named(file: unknown): string {
  const path = typeof file === 'string' ? posix.normalize(file.replaceAll('\\', '/')) : '';
  if (!kindOf(path) || path.startsWith('/') || path.startsWith('../') || path.includes(':')) throw new Refused('that is not a picture, a film or a sound of this film');
  return path;
}

/** The copy is hashed and not the file, so that the two agree also while somebody writes on it. */
async function layBy(root: string, full: string): Promise<{ hash: string; copy?: string }> {
  if ((await stat(full)).size > MOST) return { hash: await hashOf(full) };
  await mkdir(join(root, pages.heartCopies), { recursive: true });
  const half = join(root, pages.heartCopies, `${process.pid}.writing`);
  try {
    await copyFile(full, half);
    const hash = await hashOf(half);
    const copy = `${pages.heartCopies}/${hash}${extname(full).toLowerCase()}`;
    if (!inside(root, copy)) await rename(half, join(root, copy));
    return { hash, copy };
  } finally { await rm(half, { force: true }); }
}

/** One at a time (answer.ts). A set and not a toggle: the same request twice changes nothing more. */
export async function setHeart(root: string, { file: asked, on }: HeartRequest, now = new Date()): Promise<void> {
  const file = named(asked);
  if (typeof on !== 'boolean') throw new Refused('on or off');
  const full = inside(root, file);
  if (on && !full) throw new Refused('that file is not there');
  const rows = read(root);
  const next = on ? await withIt(root, rows, file, full!, clockText(now)) : taken(rows, file, full && await hashOf(full));
  for (const r of rows) if (r.copy && !next.includes(r)) back.set(join(root, r.copy), r);
  if (next !== rows) writeWhole(join(root, pages.hearts), `${JSON.stringify(next, null, 1)}\n`);
}

async function withIt(root: string, rows: HeartRow[], file: string, full: string, at: string): Promise<HeartRow[]> {
  if (rows.some((r) => r.copy === file)) return rows;
  const was = back.get(join(root, file));
  if (was) return given(rows, { ...was, at });
  return given(rows, { file, at, ...(await layBy(root, full)) });
}
