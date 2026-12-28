/**
 * What a loved thing is shown by: of a film the one of eight frames spread over it with the most in it, of a sheet its
 * last still. Made once, in the background, and kept with the other small pictures; until it is there, or where none
 * is needed, the work stands for itself.
 */
import { pages } from '../../shared/folders.ts';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { kindOf } from '../media/kinds.ts';
import { contrast, lastStill } from './studio-still.ts';

const FRAMES = 8;

const run = (program: string, args: string[]) => new Promise<Buffer>((done, fail) => {
  execFile(program, args, { windowsHide: true, encoding: 'buffer', maxBuffer: 16_000_000, timeout: 60_000 },
    (error, out) => (error ? fail(error) : done(out as Buffer)));
});
const ffmpeg = (args: string[]) => run('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args]);
const grey = (input: string[], w: number, h: number) =>
  ffmpeg([...input, '-frames:v', '1', '-vf', `scale=${w}:${h},format=gray`, '-threads', '1', '-f', 'rawvideo', 'pipe:1']);

/** Written under another name first: a half picture is never shown. */
async function write(input: string[], filter: string, to: string): Promise<void> {
  const half = `${to}.writing.jpg`;
  await ffmpeg([...input, '-frames:v', '1', '-vf', filter, '-pix_fmt', 'yuvj420p', '-q:v', '3', '-threads', '1', half]);
  renameSync(half, to);
}

async function ofFilm(film: string, to: string): Promise<void> {
  const seconds = Number(String(await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film]))) || 0;
  let best = { at: '0', has: -1 };
  for (let i = 0; i < FRAMES; i++) {
    const at = ((seconds * (i + 0.5)) / FRAMES).toFixed(2);
    const has = contrast(await grey(['-ss', at, '-i', film], 160, 90));
    if (has > best.has) best = { at, has };
  }
  await write(['-ss', best.at, '-i', film], "scale='min(960,iw)':-2", to);
}

const SIDE = 480;

async function ofSheet(sheet: string, to: string): Promise<void> {
  const still = lastStill(await grey(['-i', sheet], SIDE, SIDE), SIDE, SIDE);
  if (!still) return;
  const { x, y, w, h } = still;
  await write(['-i', sheet], `crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale='min(960,iw)':-2`, to);
}

const asked = new Set<string>();
/** One at a time: the computer is rendering. */
let line: Promise<unknown> = Promise.resolve();

export function faceStill(root: string, file: string): string | undefined {
  // A site that keeps its small pictures elsewhere shows the work itself: only what lies in the production has an address.
  if (process.env.GREENLIGHT_CACHE) return;
  const home = `${pages.small}/loved`;
  const full = join(root, file);
  const s = statSync(full, { throwIfNoEntry: false });
  if (!s) return;
  const name = createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}`).digest('hex').slice(0, 20);
  const rel = `${home}/${name}.jpg`;
  if (existsSync(join(root, rel))) return rel;
  if (!asked.has(rel)) {
    asked.add(rel);
    mkdirSync(join(root, home), { recursive: true });
    const make = kindOf(file) === 'video' ? ofFilm : ofSheet;
    line = line.then(() => make(full, join(root, rel))).catch((e: Error) => console.error(`no face for ${file}: ${e.message}`));
  }
}
