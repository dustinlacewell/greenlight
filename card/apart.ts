/**
 * Starts one of our own programs as nobody's child. `taskkill /T`, and the `timeout` and `kill` of Git for Windows, end a program with
 * all its children and theirs, which they find by the number of the parent. So a go-between starts it, and is gone.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { Helper } from './helper.ts';
import { LINE, type Place } from './place.ts';
import { quoted } from './which.ts';

/** `file` lies beside us. `folder`: where it runs, so that it keeps no folder of the caller in hand. */
export function apart(file: string, args: string[], folder: string): void {
  spawn(process.execPath, [import.meta.filename, file, ...args], { cwd: folder, stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' }).on('error', () => {}).unref();
}
/** The go-between's part. Whoever calls this must end soon after. */
export function leaveBehind(file: string, args: string[], folder: string): void {
  spawn(process.execPath, [join(import.meta.dirname, file), ...args], { cwd: folder, stdio: 'ignore', windowsHide: true, detached: true }).unref();
}

/**
 * Starts the broker of a line. Whoever runs inside a job on Windows starts it outside that job: otherwise the turn would wait until
 * all that the job started has ended, and the broker until the turn has ended. `start`: `leaveBehind` for a caller that ends soon after.
 */
export async function startBroker(place: Place, start = apart): Promise<void> {
  if (process.platform !== 'win32' || !process.env[LINE]) return start('broker.ts', [JSON.stringify(place)], place.folder);
  const helper = new Helper(), command = [process.execPath, join(import.meta.dirname, 'broker.ts'), JSON.stringify(place)].map(quoted).join(' ');
  try { await helper.ask(`outside ${[place.folder, command].map((words) => Buffer.from(words).toString('base64')).join(' ')}`); } finally { helper.end(); }
}

if (import.meta.main) {
  const [file, ...args] = process.argv.slice(2);
  leaveBehind(file, args, process.cwd());
}
