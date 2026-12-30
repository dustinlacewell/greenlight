/** Other programs, run to their end. Who calls hands in `run`, so that a test can say what they answer. */
import { spawnSync } from 'node:child_process';

export type Done = { status: number | null; stdout: Uint8Array; stderr: Uint8Array };
/** `folder`: where it runs. `longest`: milliseconds; one that takes longer is stopped, and that is a fault. */
export interface How { folder?: string; longest?: number }
/** null: there is no such program. */
export type Run = (program: string, args: string[], how?: How) => Done | null;

export const spawn: Run = (program, args, { folder, longest } = {}) => {
  const done = spawnSync(program, args, { cwd: folder, timeout: longest, maxBuffer: Infinity, windowsHide: true });
  if ((done.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') return null;
  if (done.error) throw done.error;
  return done;
};

/** Its words as UTF-8, with one kind of line end. */
export const wordsOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8').replace(/\r\n?/g, '\n');
