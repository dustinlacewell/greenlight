/** A film or a sound before it plays: its length and shape, and the heights of its wave. On the processor alone. */
import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import type { FilmInfo, Wave } from '../../shared/types.ts';
import { rank } from './rank.ts';

const RATE = 4000;
const BARS = 64;

function run(tool: string, args: string[]): Promise<Buffer> {
  return new Promise((done, fail) => {
    const child = execFile(tool, args, { windowsHide: true, encoding: 'buffer', maxBuffer: 64_000_000, timeout: 60_000 },
      (error, out) => (error ? fail(error) : done(out as Buffer)));
    rank(child.pid, true);
  });
}

interface Stream { codec_type?: string; width?: number; height?: number; r_frame_rate?: string; nb_frames?: string; duration?: string }

/** "24/1", "30000/1001". */
function rateOf(picture?: Stream): number {
  const [a, b = 1] = (picture?.r_frame_rate ?? '').split('/').map(Number);
  return a > 0 && b > 0 ? a / b : 0;
}

/** What ffprobe says, as the page needs it. Pure. */
export function filmInfo(json: string): FilmInfo {
  const all = JSON.parse(json) as { format?: { duration?: string }; streams?: Stream[] };
  const picture = all.streams?.find((s) => s.codec_type === 'video');
  const seconds = Number(all.format?.duration) || 0;
  const fps = rateOf(picture);
  return {
    seconds, width: picture?.width ?? 0, height: picture?.height ?? 0,
    sound: !!all.streams?.some((s) => s.codec_type === 'audio'),
    fps, frames: Number(picture?.nb_frames) || Math.floor((Number(picture?.duration) || seconds) * fps),
  };
}

/** The loudness of each of `bars` equal parts of 16-bit samples, the loudest part as 1. Pure. */
export function heights(pcm: Buffer, bars = BARS): number[] {
  const samples = Math.floor(pcm.length / 2);
  const out = Array.from({ length: bars }, (_, i) => {
    const from = Math.floor((i * samples) / bars);
    const to = Math.floor(((i + 1) * samples) / bars);
    let sum = 0;
    for (let k = from; k < to; k++) sum += pcm.readInt16LE(k * 2) ** 2;
    return to > from ? Math.sqrt(sum / (to - from)) : 0;
  });
  const top = Math.max(1, ...out);
  return out.map((v) => Math.round((v / top) * 100) / 100);
}

export function sounds() {
  const held = new Map<string, Promise<unknown>>();
  function once<T>(full: string, tag: string, make: () => Promise<T>): Promise<T> {
    const s = statSync(full);
    const key = `${full}|${s.mtimeMs}|${s.size}|${tag}`;
    let have = held.get(key) as Promise<T> | undefined;
    if (!have) {
      held.set(key, (have = make()));
      have.catch(() => held.delete(key));
    }
    return have;
  }
  const info = (full: string) => once(full, 'info', async () => filmInfo(String(await run('ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate,nb_frames,duration', '-of', 'json', full]))));
  const wave = (full: string) => once<Wave>(full, 'wave', async () => {
    const pcm = await run('ffmpeg', ['-nostdin', '-v', 'error', '-i', full, '-vn', '-ac', '1', '-ar', String(RATE), '-threads', '1', '-f', 's16le', 'pipe:1']);
    return { seconds: pcm.length / 2 / RATE, bars: heights(pcm) };
  });
  return { info, wave };
}
export type Sounds = ReturnType<typeof sounds>;
