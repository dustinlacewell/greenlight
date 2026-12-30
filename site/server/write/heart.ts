/** The patron loves a picture, a film or a sound, or takes that back. A copy is laid by, because makers draw over their tries. */
import { pages } from '../../shared/folders.ts';
import { copyFile, mkdir, rename, rm, stat } from 'node:fs/promises';
import { extname, join, posix } from 'node:path';
import { threadId } from 'node:worker_threads';
import type { HeartRequest } from '../../shared/types.ts';
import { inside } from '../base/inside.ts';
import { hashOf } from '../media/hash.ts';
import { kindOf } from '../media/kinds.ts';
import { given, parseHearts, taken, type HeartRow } from '../read/hearts.ts';
import { unix } from '../../../core/formats/text.ts';
import { changePage, type Format } from '../../../core/store/page.ts';
import { clockText } from '../../../core/formats/times.ts';
import { Refused } from '../../../core/refused.ts';

/** A larger file gets its heart without a copy. */
const MOST = 60 * 1024 * 1024;

/** What was taken back while the server runs: a second tap on a copy gives the same heart again, with its own file. */
const back = new Map<string, HeartRow>();

const HEARTS: Format<HeartRow[]> = {
  parse: (text) => { try { return parseHearts(unix(text)); } catch { throw new Refused('the list of hearts is broken, so nothing was changed'); } },
  print: (rows) => `${JSON.stringify(rows, null, 1)}\n`,
};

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
  const half = join(root, pages.heartCopies, `${process.pid}.${threadId}.writing`);
  try {
    await copyFile(full, half);
    const hash = await hashOf(half);
    const copy = `${pages.heartCopies}/${hash}${extname(full).toLowerCase()}`;
    if (!inside(root, copy)) await rename(half, join(root, copy));
    return { hash, copy };
  } finally { await rm(half, { force: true }); }
}

/** A set and not a toggle: the same request twice changes nothing more. */
export async function setHeart(root: string, { file: asked, on }: HeartRequest, now = new Date()): Promise<void> {
  const file = named(asked);
  if (typeof on !== 'boolean') throw new Refused('on or off');
  const full = inside(root, file);
  if (on && !full) throw new Refused('that file is not there');
  const change = on ? await withIt(root, file, full!, clockText(now)) : without(file, full && await hashOf(full));
  let gone: HeartRow[] = [];
  await changePage(join(root, pages.hearts), HEARTS, (rows) => {
    const next = change(rows);
    gone = rows.filter((r) => !next.includes(r));
    return next;
  });
  for (const r of gone) if (r.copy) back.set(join(root, r.copy), r);
}

type Change = (rows: HeartRow[]) => HeartRow[];
const without = (file: string, hash?: string): Change => (rows) => taken(rows, file, hash);

/** The file is hashed and copied before the page is held: a large one takes long. */
async function withIt(root: string, file: string, full: string, at: string): Promise<Change> {
  const was = back.get(join(root, file));
  const row = was ? { ...was, at } : { file, at, ...(await layBy(root, full)) };
  return (rows) => (rows.some((r) => r.copy === file) ? rows : given(rows, row));
}
