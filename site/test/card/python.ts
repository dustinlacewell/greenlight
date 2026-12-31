/** Python, in which the client of the line is written, as the programs that draw are. */
import { spawnSync } from 'node:child_process';

export const PYTHON = process.platform === 'win32' ? 'python' : 'python3';

/** `program` finds the inputs in `given` and leaves its answers in `out`. */
export function python<T>(program: string, given: unknown): T {
  const text = `import json, sys\nsys.stdin.reconfigure(encoding='utf-8')\nsys.stdout.reconfigure(encoding='utf-8')\ngiven = json.load(sys.stdin)\n${program}\nprint(json.dumps(out))`;
  const done = spawnSync(PYTHON, ['-W', 'ignore', '-c', text], { input: JSON.stringify(given), encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 });
  if (done.status !== 0) throw new Error(done.stderr);
  return JSON.parse(done.stdout) as T;
}
