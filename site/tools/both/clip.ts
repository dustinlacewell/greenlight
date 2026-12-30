/** A real film, tiny, for the runs that open one. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const made = new Map<string, Uint8Array>();

/** `seconds` of a test pattern; with `tone` it has a sound. */
export function clip(seconds = 1, tone = true, ending = 'mp4'): Uint8Array {
  const key = `${seconds} ${tone} ${ending}`;
  if (!made.has(key)) {
    const folder = mkdtempSync(join(tmpdir(), 'both-clip-'));
    const film = join(folder, `clip.${ending}`);
    const sound = tone ? ['-f', 'lavfi', '-i', `sine=300:d=${seconds}`, '-af', 'volume=0.8', '-shortest'] : [];
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=160x90:r=24:d=${seconds}`, ...sound, '-pix_fmt', 'yuv420p', film]);
    made.set(key, readFileSync(film));
    rmSync(folder, { recursive: true, force: true });
  }
  return made.get(key)!;
}
