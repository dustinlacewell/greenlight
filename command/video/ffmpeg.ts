/** The one door to ffmpeg and ffprobe. Who calls hands in `run`; what is asked of them is built by pure functions. */
import { Refused } from '../../core/refused.ts';
import { wordsOf, type Run } from '../programs.ts';

export type Facts = { seconds: number; width: number; height: number; fps: number; sound: boolean };

/** What it said on stdout and on stderr. */
export function call(run: Run, program: string, args: string[]): { out: string; err: string } {
  const done = run(program, args) ?? missing(program);
  const [out = '', err = ''] = [done.stdout, done.stderr].map(wordsOf);
  if (done.status !== 0) throw new Refused(`${program} failed: ${err.trim().split('\n').slice(-3).join('\n')}`);
  return { out, err };
}

export const ffmpegArgs = (args: string[]) => ['-hide_banner', '-nostats', '-y', ...args];

export const ffmpeg = (run: Run, args: string[]) => call(run, 'ffmpeg', ffmpegArgs(args));

export const rawArgs = (film: string, how: string[]) => ['-v', 'error', '-nostdin', '-i', film, ...how, '-'];

/** What ffmpeg sends down the pipe, as bytes. */
export function raw(run: Run, film: string, how: string[]): Uint8Array {
  const done = run('ffmpeg', rawArgs(film, how)) ?? missing('ffmpeg');
  if (done.status !== 0) throw new Refused('ffmpeg failed: ' + [...wordsOf(done.stderr).trim()].slice(-300).join(''));
  return done.stdout;
}

export const factsArgs = (film: string) =>
  ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,avg_frame_rate', '-of', 'json', film];

export function factsOf(said: string): Facts {
  const found = JSON.parse(said) as {
    format?: { duration?: string };
    streams: { codec_type: string; width?: number; height?: number; avg_frame_rate?: string }[];
  };
  const picture = found.streams.find((stream) => stream.codec_type === 'video');
  const [above, below] = (picture?.avg_frame_rate ?? '0/1').split('/');
  return {
    seconds: Number(found.format?.duration || 0),
    width: picture?.width ?? 0,
    height: picture?.height ?? 0,
    fps: Number(above) / Math.max(1, Number(below || 1)),
    sound: found.streams.some((stream) => stream.codec_type === 'audio'),
  };
}

export const facts = (run: Run, film: string) => factsOf(call(run, 'ffprobe', factsArgs(film)).out);

function missing(program: string): never {
  throw new Refused(`${program} is not installed, and this command needs it. It comes with ffmpeg`);
}
