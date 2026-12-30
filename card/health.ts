/** Is the graphics card still there, and cool enough? NVIDIA cards only. */
import { execFile } from 'node:child_process';
import { fixed } from '../core/formats/numbers.ts';
import { Refused } from '../core/refused.ts';
import { which } from './which.ts';

const HOTTEST = 84;
const ASK = ['--query-gpu=temperature.gpu,power.draw,memory.used,memory.total', '--format=csv,noheader,nounits'];
const EVERY = 20_000, LONGEST = 30_000;

/** The first line of the driver's answer, or nothing. */
const look = (program: string): Promise<string> => new Promise((done) => {
  execFile(program, ASK, { encoding: 'utf8', timeout: LONGEST, windowsHide: true }, (error, out) => done(error ? '' : out.trim().split(/\r?\n/)[0]));
});

export function troubleIn(row: string): string {
  if (!row) return 'The graphics card does not answer.';
  const heat = Number(row.split(',')[0]);
  return heat > HOTTEST ? `The graphics card is too hot: ${fixed(heat, 0)} degrees.` : '';
}

/** Ends with a sentence when something is wrong, or after one look. */
export async function watchTheCard(once: boolean, env: Record<string, string | undefined>, folder: string, print: (words: string) => void): Promise<number> {
  const program = which('nvidia-smi', env, folder);
  if (!program) throw new Refused('nvidia-smi is not here, so nobody can ask the card.');
  for (;;) {
    const row = await look(program), trouble = troubleIn(row);
    if (trouble || once) {
      const [heat, watts, used, total] = row ? row.split(', ') : ['?', '?', '?', '?'];
      print(trouble || `All well: ${heat} degrees, ${watts} W, ${used} of ${total} MB.`);
      return trouble ? 1 : 0;
    }
    await new Promise((done) => setTimeout(done, EVERY));
  }
}
