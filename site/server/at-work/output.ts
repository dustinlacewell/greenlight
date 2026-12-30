/** The end of what a command in the background has written: Claude Code keeps it in a file of the session, in the system's folder for passing things. */
import { closeSync, fstatSync, globSync, openSync, readSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Output } from '../../shared/at-work.ts';
import { plain } from '../director/steps.ts';

const MOST = 20_000;
const NAME = /^[\w-]{1,100}$/;

export function outputFile(session: string | undefined, id: string, tmp = process.env['CLAUDE_CODE_TMPDIR'] || tmpdir()): string | undefined {
  if (!session || !NAME.test(session) || !NAME.test(id)) return undefined;
  const [path] = globSync(`claude*/*/${session}/tasks/${id}.output`, { cwd: tmp });
  return path && join(tmp, path);
}

/** Without colours, and with no key in it. The first line is left out where it was cut. */
export function endOf(path: string, most = MOST): Output {
  const file = openSync(path, 'r');
  try {
    const { size } = fstatSync(file);
    const piece = Buffer.alloc(Math.min(size, most));
    const text = piece.subarray(0, readSync(file, piece, 0, piece.length, size - piece.length)).toString('utf8');
    const cut = size > piece.length;
    return { text: plain(cut ? text.slice(text.indexOf('\n') + 1) : text), cut };
  } finally { closeSync(file); }
}
