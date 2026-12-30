/** /api/strip?p=<film>: twelve stills along a film, side by side in one picture. Made once by ffmpeg and kept. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cacheRoot } from '../media/cache-root.ts';
import { queue } from '../media/queue.ts';
import { rank } from '../media/rank.ts';
import { HALF } from '../media/half.ts';

export const STILLS = 12;
const [WIDE, HIGH] = [220, 92];

/**
 * Each still is of the middle of its own twelfth. The film is gone through once: our films have a whole picture only
 * every ten seconds, so twelve jumps into one take longer than that. Pure.
 */
export const stripArgs = (full: string, seconds: number): string[] => [
  '-ss', (seconds / STILLS / 2).toFixed(3), '-threads', '2', '-i', full, '-an',
  '-vf', `fps=${STILLS}/${seconds.toFixed(3)},scale=${WIDE}:${HIGH}:force_original_aspect_ratio=increase,crop=${WIDE}:${HIGH},setsar=1,tile=${STILLS}x1`,
  '-frames:v', '1', '-pix_fmt', 'yuvj420p', '-q:v', '4',
];

const ffmpeg = (args: string[]): Promise<boolean> => new Promise((done) => {
  const child = execFile('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { windowsHide: true, timeout: 120_000 }, (error) => done(!error));
  rank(child.pid, true);
});

const line = queue();

export async function strip(root: string, full: string, seconds: number): Promise<string | undefined> {
  if (!(seconds > 0)) return;
  const s = statSync(full);
  const dir = cacheRoot(root);
  const out = join(dir, `${createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}|strip${STILLS}`).digest('hex').slice(0, 20)}.jpg`);
  if (existsSync(out)) return out;
  const half = out.replace(/\.jpg$/, `.${HALF}.jpg`);
  const good = await line(out, async () => {
    mkdirSync(dir, { recursive: true });
    if (!(await ffmpeg([...stripArgs(full, seconds), half])) || !existsSync(half)) {
      rmSync(half, { force: true });
      return false;
    }
    renameSync(half, out);
    return true;
  });
  return good ? out : undefined;
}
