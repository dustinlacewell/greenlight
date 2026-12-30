/**
 * One frame of a film, cut from our own file at any second: small enough for a phone, or whole, with what was drawn on
 * it. The browser alone can't be trusted to stand on the exact picture.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { frameOf, inFilm, type Rate } from '../../shared/frame.ts';
import type { FilmInfo } from '../../shared/types.ts';
import type { Line } from '../../shared/strokes.ts';
import { burnt } from './burn.ts';
import { cacheRoot } from './cache-root.ts';
import { queue } from './queue.ts';
import { rank } from './rank.ts';
import { HALF } from './half.ts';

/** What the tool wrote to its way out; nothing where it failed. */
function ffmpeg(args: string[], input?: Buffer): Promise<Buffer | undefined> {
  return new Promise((done) => {
    const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'ignore'], windowsHide: true });
    rank(child.pid, true);
    const parts: Buffer[] = [];
    child.stdout!.on('data', (part: Buffer) => parts.push(part));
    child.on('error', () => done(undefined));
    child.on('close', (code) => done(code === 0 ? Buffer.concat(parts) : undefined));
    child.stdin?.on('error', () => { /* it ended early: its code says so */ });
    child.stdin?.end(input);
  });
}

/** Set half a frame before the one that is meant, the tool gives that one first. */
const from = (frame: number, { fps }: Rate, full: string) => ['-ss', Math.max(0, (frame - 0.5) / fps).toFixed(5), '-i', full];
const WIDEST = 1920;
/** With the one that was asked for come those beside it: a step to the next frame is there at once. */
const BESIDE = 2;

/** One line of work of its own: a frame they wait for does not stand behind the small stills of a page. */
export function frames(root: string) {
  const line = queue();
  const dir = cacheRoot(root);
  return {
    /** The frame's picture; undefined where the film has no such second or can't be read. */
    async at(full: string, second: number, film: FilmInfo): Promise<string | undefined> {
      if (!film.fps || !inFilm(second, film)) return undefined;
      const s = statSync(full);
      const name = createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}|frame`).digest('hex').slice(0, 20);
      const place = (frame: number) => join(dir, `${name}-f${frame}.jpg`);
      const wanted = frameOf(second, film);
      if (existsSync(place(wanted))) return place(wanted);
      const first = Math.max(0, wanted - BESIDE);
      const made = await line(place(wanted), async () => {
        // Made meanwhile, as a neighbour of the one before it in the line.
        if (existsSync(place(wanted))) return true;
        mkdirSync(dir, { recursive: true });
        const half = (frame: number) => join(dir, `${name}-f${frame}.${HALF}.jpg`);
        const many = wanted - first + 1 + BESIDE;
        await ffmpeg([...from(first, film, full), '-frames:v', String(many), '-vf', `scale='min(${WIDEST},iw)':-2`, '-pix_fmt', 'yuvj420p', '-q:v', '3',
          '-start_number', String(first), join(dir, `${name}-f%d.${HALF}.jpg`)]);
        for (let frame = first; frame < first + many; frame++) {
          if (!existsSync(half(frame))) continue;
          if (existsSync(place(frame))) rmSync(half(frame), { force: true });
          else renameSync(half(frame), place(frame));
        }
        return existsSync(place(wanted));
      });
      return made ? place(wanted) : undefined;
    },
  };
}
export type Frames = ReturnType<typeof frames>;

/** The dots of a picture file as this tool turns and reads them, with its size. */
async function dotsOf(full: string): Promise<{ width: number; height: number; dots: Buffer } | undefined> {
  const ppm = await ffmpeg(['-i', full, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'image2pipe', '-c:v', 'ppm', 'pipe:1']);
  const head = ppm && /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.toString('latin1', 0, 40));
  if (!head) return undefined;
  const [width, height, dots] = [+head[1], +head[2], ppm.subarray(head[0].length)];
  return dots.length === width * height * 3 ? { width, height, dots } : undefined;
}

const RAW = ['-f', 'rawvideo', '-pix_fmt', 'rgb24'];
const asPng = (dots: Buffer, width: number, height: number) =>
  ffmpeg([...RAW, '-s', `${width}x${height}`, '-i', 'pipe:0', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], dots);

/** A picture at its own size with the lines on it, as a PNG; undefined where it can't be read. */
export async function drawnPicture(full: string, lines: readonly Line[]): Promise<Buffer | undefined> {
  const its = await dotsOf(full);
  return its && asPng(burnt(its.dots, its.width, its.height, lines, true), its.width, its.height);
}

/** The whole frame with the lines on it, as a PNG; undefined where the film can't be read. */
export async function drawnFrame(full: string, second: number, film: FilmInfo, lines: readonly Line[]): Promise<Buffer | undefined> {
  const { width, height } = film;
  if (!film.fps || !inFilm(second, film)) return undefined;
  const dots = await ffmpeg([...from(frameOf(second, film), film, full), '-frames:v', '1', '-vf', `scale=${width}:${height}`, ...RAW, 'pipe:1']);
  if (dots?.length !== width * height * 3) return undefined;
  return asPng(burnt(dots, width, height, lines), width, height);
}
