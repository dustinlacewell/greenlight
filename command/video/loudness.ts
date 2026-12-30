/** Has the loudest point of a sound room? Measured on the finished file and between the samples (true peak):
 * making the film raises the peak, and a website that packs the sound once more raises it again. */
import { facts, ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { fixed, signed } from '../../core/formats/numbers.ts';

const REFUSED = -0.5, TIGHT = -1, AIM = -1.5;

/** (may it go, one sentence) */
export type Verdict = [ok: boolean, said: string];

export const peakArgs = (film: string) => ['-i', film, '-map', '0:a:0', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'];

export function peakOf(said: string): number | null {
  const last = [...said.matchAll(/^ *Peak: +(\S+)/gm)].at(-1)?.[1];
  if (last === undefined) return null;
  return last === '-inf' ? -Infinity : Number(last);
}

/** True peak in dB; null when there is no sound; -Infinity when it is silent. */
export function peak(run: Run, film: string): number | null {
  if (!facts(run, film).sound) return null;
  return peakOf(ffmpeg(run, peakArgs(film)).err);
}

export function room(level: number | null): Verdict {
  if (level === null) return [true, 'There is no sound in it.'];
  if (level === -Infinity) return [true, 'There is a sound track, and nothing in it.'];
  const point = `Loudest point ${signed(level, 1)} dB`;
  if (level > REFUSED) {
    const down = fixed(level - AIM, 1);
    return [false, `${point}: no room. Turn the whole sound down by ${down} dB and nothing else: -af volume=-${down}dB`];
  }
  if (level > TIGHT) return [true, `${point}: it goes, but it is tight. Aim at ${AIM}.`];
  return [true, `${point}: room enough.`];
}
