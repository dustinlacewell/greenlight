/** The one door to ffmpeg and ffprobe. Who calls hands in `run`; what is asked of them is built by pure functions. */
import { spawnSync } from 'node:child_process';

import { Refused } from '../../core/refused.ts';

export type Done = { status: number | null; stdout: Uint8Array; stderr: Uint8Array };
/** Runs a program to its end. null: there is no such program. */
export type Run = (program: string, args: string[]) => Done | null;
export type Facts = { seconds: number; width: number; height: number; fps: number; sound: boolean };

export const spawn: Run = (program, args) => {
  const done = spawnSync(program, args, { maxBuffer: Infinity, windowsHide: true });
  if ((done.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') return null;
  if (done.error) throw done.error;
  return done;
};

/** What it said on stdout and on stderr. */
export function call(run: Run, program: string, args: string[]): { out: string; err: string } {
  const done = run(program, args) ?? missing(program);
  const [out = '', err = ''] = [done.stdout, done.stderr].map((bytes) => utf8(bytes).replace(/\r\n?/g, '\n'));
  if (done.status !== 0) throw new Refused(`${program} failed: ${err.trim().split('\n').slice(-3).join('\n')}`);
  return { out, err };
}

export const ffmpegArgs = (args: string[]) => ['-hide_banner', '-nostats', '-y', ...args];

export const ffmpeg = (run: Run, args: string[]) => call(run, 'ffmpeg', ffmpegArgs(args));

export const rawArgs = (film: string, how: string[]) => ['-v', 'error', '-nostdin', '-i', film, ...how, '-'];

/** What ffmpeg sends down the pipe, as bytes. */
export function raw(run: Run, film: string, how: string[]): Uint8Array {
  const done = run('ffmpeg', rawArgs(film, how)) ?? missing('ffmpeg');
  if (done.status !== 0) throw new Refused('ffmpeg failed: ' + [...utf8(done.stderr).trim()].slice(-300).join(''));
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

const utf8 = (bytes: Uint8Array) => Buffer.from(bytes).toString('utf8');

function missing(program: string): never {
  throw new Refused(`${program} is not installed, and this command needs it. It comes with ffmpeg`);
}
