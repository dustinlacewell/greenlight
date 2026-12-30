/** What is different in a page since a moment. Git knows it to the line; without git the clock of the file says only that it was changed. */
import { join } from 'node:path';
import { first } from '../core/formats/text.ts';
import { clockText } from '../core/formats/times.ts';
import { mtime, read } from '../core/store/files.ts';
import type { Desk } from './command.ts';
import { wordsOf } from './programs.ts';

/** signs of one page's difference that are kept: enough to judge it */
const MOST = 6000;

/** The changed lines, committed or not; '' where nobody knows them, nothing where nothing changed. `name`: from the top. */
export function difference({ production, run }: Pick<Desk, 'production' | 'run'>, name: string, since: Date): string | undefined {
  const git = (...words: string[]): string => wordsOf(run('git', ['-C', production.root, ...words])?.stdout ?? new Uint8Array());
  const full = join(production.root, name);
  const touched = mtime(full) >= since.getTime() / 1000;
  if (git('rev-parse', '--is-inside-work-tree').trim() !== 'true') return touched ? '' : undefined;
  const base = git('rev-list', '-1', `--before=${clockText(since)}:${String(since.getSeconds()).padStart(2, '0')}`, 'HEAD').trim();
  if (base && git('ls-tree', '--name-only', base, '--', name).trim()) {
    const lines = /^(@@|Binary files)[\s\S]*/m.exec(git('diff', '-U1', '--ignore-space-at-eol', base, '--', name));
    return lines ? first(lines[0].replace(/\n+$/, ''), MOST) : undefined;
  }
  return touched ? first(allNew(read(full)), MOST) : undefined;
}

/** A picture, a film and a sound have no lines. */
const allNew = (text: string): string => (text.includes('\uFFFD') ? '' : text.replace(/\n+$/, '').split('\n').map((line) => `+${line}`).join('\n'));
