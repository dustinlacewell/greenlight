/** Runs the same inputs through the older Python, which is the specification, as long as it still lies beside us. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const SOURCE = resolve(import.meta.dirname, '../../../src');
export const PYTHON = process.platform === 'win32' ? 'python' : 'python3';
export const both = existsSync(resolve(SOURCE, 'greenlight/core/order.py')) && spawnSync(PYTHON, ['--version'], { windowsHide: true }).status === 0;

/** `program` finds the inputs in `given` and leaves its answers in `out`. */
export function python<T>(program: string, given: unknown): T {
  const text = `import json, sys\nsys.path.insert(0, ${JSON.stringify(SOURCE)})\nsys.stdin.reconfigure(encoding='utf-8')\nsys.stdout.reconfigure(encoding='utf-8')\ngiven = json.load(sys.stdin)\n${program}\nprint(json.dumps(out))`;
  const done = spawnSync(PYTHON, ['-W', 'ignore', '-c', text], { input: JSON.stringify(given), encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new Error(done.stderr);
  return JSON.parse(done.stdout) as T;
}

/** The same numbers each time. */
export function dice(seed: number) {
  let s = seed;
  const roll = (): number => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const whole = (below: number) => Math.floor(roll() * below);
  return { roll, whole, one: <T>(of: readonly T[]): T => of[whole(of.length)], some: <T>(most: number, make: (i: number) => T): T[] => Array.from({ length: whole(most + 1) }, (_, i) => make(i)) };
}
