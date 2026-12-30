/** A new film under a loved one, so that one sees what was lost. */
import { facts, ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { fixed } from '../../core/formats/numbers.ts';

const WIDTH = 320;

export type Film = { path: string; seconds: number };

/** Both rows run over the whole length of their film. */
export function besideArgs(loved: Film, fresh: Film, out: string, moments: number): string[] {
  const row = (k: number, film: Film) =>
    `[${k}:v]fps=${fixed(moments / film.seconds, 6)}:round=up,scale=${WIDTH}:-2,setsar=1,tile=${moments}x1:padding=4:nb_frames=${moments}[r${k}]`;
  return ['-i', loved.path, '-i', fresh.path, '-filter_complex',
    `${row(0, loved)};${row(1, fresh)};[r0]pad=iw:ih+16:0:0:white[a];[a][r1]vstack`,
    '-frames:v', '1', '-update', '1', out];
}

export function beside(run: Run, loved: string, fresh: string, out: string, moments = 6): string {
  const timed = (path: string): Film => ({ path, seconds: facts(run, path).seconds });
  ffmpeg(run, besideArgs(timed(loved), timed(fresh), out, moments));
  return `${out}: the loved one above, the new one below. Ask of each picture above: where is this below?`;
}
