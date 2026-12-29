/** How loud a film is along its length, for the wave under a clip: twenty numbers a second, on one scale for all films. */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { keeper } from './kept.ts';
import { rank } from './rank.ts';

const AT_ONCE = 2;
const A_SECOND = 20;
const RATE = 8000;
const SAMPLES = RATE / A_SECOND;
/** the quietest that is told, in decibels under full scale */
const FLOOR = 60;

/** 0 is silence or next to it, 100 is as loud as a file can be; the steps between are even to the ear. Pure. */
export function loudnessOf(sumOfSquares: number, samples: number): number {
  const level = Math.sqrt(sumOfSquares / samples) / 32768;
  return level > 0 ? Math.round(Math.min(100, Math.max(0, 100 + (20 * Math.log10(level) * 100) / FLOOR))) : 0;
}

/** Takes 16-bit samples as they come, in pieces of any size. */
export function meter() {
  const told: number[] = [];
  let [sum, count] = [0, 0];
  let odd: Buffer = Buffer.alloc(0);
  const tell = () => { told.push(loudnessOf(sum, count)); [sum, count] = [0, 0]; };
  return {
    take(piece: Buffer) {
      const all = odd.length ? Buffer.concat([odd, piece]) : piece;
      const even = all.length - (all.length % 2);
      for (let at = 0; at < even; at += 2) {
        sum += all.readInt16LE(at) ** 2;
        if (++count === SAMPLES) tell();
      }
      odd = all.subarray(even);
    },
    /** All of it; what is left of the last twentieth of a second counts as one. */
    all(): number[] { if (count) tell(); return told; },
  };
}

/** Undefined where the tool could not read it. */
const heard = (full: string): Promise<number[] | undefined> => new Promise((done) => {
  const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', full, '-vn', '-ac', '1', '-ar', String(RATE), '-threads', '1', '-f', 's16le', 'pipe:1'],
    { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  rank(child.pid, true);
  const by = meter();
  child.stdout.on('data', by.take);
  child.on('error', () => done(undefined));
  child.on('close', (code) => done(code === 0 ? by.all() : undefined));
});

/** The path of the list, once it is made; undefined where the film can't be read. `sound`: it has any. */
export function loudness(root: string) {
  const keep = keeper(root, AT_ONCE);
  return (full: string, sound: boolean): Promise<string | undefined> => keep(full, `loudness${A_SECOND}`, 'json', async (half) => {
    const list = sound ? await heard(full) : [];
    if (list) writeFileSync(half, JSON.stringify(list));
    return !!list;
  });
}
export type Loudness = ReturnType<typeof loudness>;
