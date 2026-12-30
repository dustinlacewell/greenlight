/** Numbered pictures and one sound become a film that plays everywhere in the right colours. */
import { renameSync } from 'node:fs';
import { basename, extname } from 'node:path';

import { facts, ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { peak, room } from './loudness.ts';
import { Refused } from '../../core/refused.ts';
import { fixed } from '../../core/formats/numbers.ts';
import { tidy } from '../../core/formats/paths.ts';

const RIGHT_COLOURS = ['-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];

/** `sound` is '' for a silent film. */
export function joinArgs(pictures: string, sound: string, made: string, fps: number): string[] {
  const more = sound ? ['-i', sound, '-c:a', 'aac', '-b:a', '256k', '-shortest'] : [];
  return ['-framerate', String(fps), '-i', pictures, ...more.slice(0, 2), ...RIGHT_COLOURS,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', ...more.slice(2), '-movflags', '+faststart', made];
}

/** Where the film is made before it has passed, beside OUT. */
export function noRoomName(out: string): string {
  const suffix = extname(out);
  return out.slice(0, out.length - basename(out).length) + basename(out, suffix) + '.no-room' + (suffix || '.mp4');
}

/** OUT is only replaced by a film that passed; a refused one lies beside it. Returns what there is to say. */
export function join(run: Run, pictures: string, sound: string, out: string, fps: number): string[] {
  const to = tidy(out), made = noRoomName(to);
  ffmpeg(run, joinArgs(pictures, sound, made, fps));
  const [good, said] = room(peak(run, made));
  if (!good) throw new Refused(`${to} was not made. ${said}\nThe refused film: ${made}`);
  renameSync(made, to);
  const seen = facts(run, to);
  const lines = [`${to}: ${seen.width} x ${seen.height}, ${fixed(seen.seconds, 2)} seconds. ${said}`];
  if (sound) {
    const longer = facts(run, sound).seconds - seen.seconds;
    if (Math.abs(longer) > 1 / fps)
      lines.push(`The sound is ${fixed(Math.abs(longer), 2)} seconds ${longer > 0 ? 'longer' : 'shorter'} than the pictures. Does it belong to this cut?`);
  }
  return lines;
}
