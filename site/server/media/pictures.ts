/** Small pictures, made once by ffmpeg and kept (small.ts), in the order of the line. */
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Ahead } from './ahead.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { line, type Job, type Run } from './line.ts';
import { rank } from './rank.ts';
import { placeOf, waysTo, type Small } from './small.ts';
import { HALF } from './half.ts';

function ffmpeg(args: string[], run: Run): Promise<boolean> {
  return new Promise((done) => {
    const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { stdio: 'ignore', windowsHide: true });
    rank((run.pid = child.pid), run.waited);
    child.on('error', () => done(false));
    child.on('exit', (code) => { run.pid = undefined; done(code === 0); });
  });
}

/** A film's length in seconds; 0 when it can't be told. */
const lengthOf = (full: string): Promise<number> => new Promise((done) => {
  execFile('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', full], { windowsHide: true },
    (error, out) => done(error ? 0 : Number(out) || 0));
});

/** Grey pixels of a small copy: black where next to none of them is lit. A night picture with a few lights is not. Pure. */
export function isBlack(grey: Uint8Array): boolean {
  let lit = 0;
  for (const v of grey) if (v > 40) lit++;
  return lit < grey.length * 0.004;
}

const black = (file: string): Promise<boolean> => new Promise((done) => {
  execFile('ffmpeg', ['-nostdin', '-v', 'error', '-i', file, '-vf', 'scale=160:90,format=gray', '-f', 'rawvideo', '-threads', '1', 'pipe:1'],
    { windowsHide: true, encoding: 'buffer' }, (error, out) => done(!error && out.length > 0 && isBlack(out as Buffer)));
});

/** A still this light in bytes may be a black one made before black ones were passed over. */
const DOUBTFUL = 9000;

export function pictures(root: string) {
  const stills = line();
  /** the light ones looked at since the server started */
  const looked = new Set<string>();
  const stands = (out: string, film: boolean): boolean => existsSync(out) && (!film || looked.has(out) || statSync(out).size >= DOUBTFUL);

  const making = (full: string, small: Small, out: string): Job => async (run) => {
    const film = kindOf(full) === 'video';
    if (existsSync(out) && (stands(out, film) || !(await black(out)))) {
      looked.add(out);
      return true;
    }
    const half = out.replace(/(\.\w+)$/, `.${HALF}$1`);
    const dark = out.replace(/(\.\w+)$/, `.${HALF}-dark$1`);
    mkdirSync(dirname(out), { recursive: true });
    let kept = false;
    for (const args of waysTo(full, small, film ? await lengthOf(full) : 0)) {
      if (!(await ffmpeg([...args, half], run)) || !existsSync(half)) continue;
      if (!film || !(await black(half))) {
        renameSync(half, out);
        rmSync(dark, { force: true });
        return true;
      }
      // Black all through is the truth of some films: the first is kept in case none is lit.
      if (!kept) { renameSync(half, dark); kept = true; }
    }
    rmSync(half, { force: true });
    if (!kept) return false;
    renameSync(dark, out);
    looked.add(out);
    return true;
  };
  return {
    /** Its path, once it is made. `gone`: nobody waits for it any more. */
    async small(full: string, small: Small, gone?: AbortSignal): Promise<string | undefined> {
      const out = placeOf(root, full, small);
      if (stands(out, kindOf(full) === 'video')) return out;
      return (await stills.ask(out, making(full, small, out), gone)) ? out : undefined;
    },
    beforehand(list: readonly Ahead[]): void {
      stills.beforehand(list.map(({ full, small, out, mtime }) => ({ key: out, ahead: mtime, job: making(full, small, out) })));
    },
  };
}
export type Pictures = ReturnType<typeof pictures>;
