/** The mean light of every picture of a film, 0 to 1. */
import { ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';

export const lightArgs = (film: string) => ['-v', 'error', '-i', film, '-an', '-vf',
  'scale=160:-2:out_range=tv,format=yuv420p,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'];

export const lightOf = (said: string) => [...said.matchAll(/YAVG=([\d.]+)/g)].map((found) => Math.max(0, (Number(found[1]) - 16) / 219));

export const light = (run: Run, film: string) => lightOf(ffmpeg(run, lightArgs(film)).out);
