/** The scrub sheet of a film (shared/scrub.ts) as a picture. */
import { execFile } from 'node:child_process';
import type { ScrubSheet } from '../../shared/scrub.ts';
import { keeper } from './kept.ts';
import { rank } from './rank.ts';

const AT_ONCE = 2;

/** `round=up`: each frame is the one that is seen at its second, and not one after it. Pure. */
export const scrubArgs = (full: string, { columns, rows, step, width, height }: ScrubSheet): string[] => [
  '-threads', '2', '-i', full, '-an', '-sn',
  '-vf', `fps=1/${step.toFixed(6)}:start_time=0:round=up,scale=${width}:${height}:force_original_aspect_ratio=decrease,`
    + `pad=${width}:${height}:-1:-1,setsar=1,tile=${columns}x${rows}`,
  '-frames:v', '1', '-pix_fmt', 'yuvj420p', '-q:v', '5',
];

const ffmpeg = (args: string[]): Promise<boolean> => new Promise((done) => {
  const child = execFile('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { windowsHide: true, timeout: 600_000 }, (error) => done(!error));
  rank(child.pid, true);
});

/** The path of the picture, once it is made; undefined where the film can't be read. */
export function scrubs(root: string) {
  const keep = keeper(root, AT_ONCE);
  return (full: string, sheet: ScrubSheet): Promise<string | undefined> =>
    keep(full, `scrub|${JSON.stringify(sheet)}`, 'jpg', (half) => ffmpeg([...scrubArgs(full, sheet), half]));
}
export type Scrubs = ReturnType<typeof scrubs>;
