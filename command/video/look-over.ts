/** Everything a machine can see in a finished film, asked at once. It names seconds to look at. The eye decides. */
import { facts, ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { light } from './light.ts';
import { peak, room, type Verdict } from './loudness.ts';
import { figures, fixed } from '../../core/formats/numbers.ts';

/** The rules on the mean light of each picture, handed in by the caller. */
export type Looking = {
  darkSeconds(light: number[], fps: number): [from: number, to: number][];
  leaps(light: number[], fps: number): number[];
  flashes(light: number[], fps: number): [most: number, at: number];
  times(seconds: number[]): string;
  mostFlashes: number;
};

export function lookOver(run: Run, looking: Looking, film: string): Verdict[] {
  const seen = facts(run, film);
  const fps = seen.fps || 24;
  const values = light(run, film);
  const dark = looking.darkSeconds(values, fps);
  const still = standing(run, film);
  const leaps = looking.leaps(values, fps);
  const [most, at] = looking.flashes(values, fps);
  return [
    [true, `${seen.width} x ${seen.height}, ${figures(fps)} pictures a second, ${fixed(seen.seconds, 2)} seconds`],
    [!dark.length, dark.length
      ? 'Black: ' + dark.map(([from, to]) => `${fixed(from, 1)} to ${fixed(to, 1)} s`).join(', ')
      : 'There is something to see in every second.'],
    [!still.length, still.length ? `Nothing moves at all from ${looking.times(still)} s on` : 'The picture never freezes.'],
    [!leaps.length, leaps.length
      ? `The light of the whole picture jumps at ${looking.times(leaps)} s. A cut? Or a fault?`
      : 'The light never jumps.'],
    [most <= looking.mostFlashes,
      (most ? `${most} flashes in the second from ${fixed(at, 1)} s. More than ${looking.mostFlashes} can hurt people. ` : 'No flashes. ') +
      'This sees only the whole picture: small flashing parts need a real test.'],
    room(peak(run, film)),
  ];
}

export const standingArgs = (film: string, longest: number) =>
  ['-i', film, '-an', '-vf', `freezedetect=n=0.0005:d=${longest}`, '-f', 'null', '-'];

/** Seconds at which the picture freezes for longer than half a second. */
export function standing(run: Run, film: string, longest = 0.5): number[] {
  const { err } = ffmpeg(run, standingArgs(film, longest));
  return [...err.matchAll(/freeze_start: ([\d.]+)/g)].map((found) => Number(found[1]));
}
