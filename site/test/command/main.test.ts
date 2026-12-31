import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { SENTENCES } from '../../../command/list.ts';
import packageFile from '../../../package.json' with { type: 'json' };
import { both, python } from '../card/both.ts';
import { studio } from './studio.ts';

const HOME = resolve(import.meta.dirname, '../../../command/commands');
const ported = readdirSync(HOME).map((file) => file.replace(/\.ts$/, ''));

it('the overview tells every command, and the same as the Python', async () => {
  const { call } = studio();
  const told = await call();
  expect(told).toMatchObject({ code: 0, err: '' });
  // `elements`, `changelog`, `peer` and `talk` have no twin in the Python.
  if (both) expect(told.out.replace(/^  (elements|changelog|peer|talk) .*\n/gm, '')).toBe(python('from greenlight.cli import overview\nout = overview()', {}));
  expect([await call('help'), await call('--help'), await call('help', 'no-such-thing')]).toEqual([told, told, told]);
});

it('every file of commands/ is in the list and has its help page', async () => {
  const { call } = studio();
  for (const name of ported) {
    const page = await call('help', name);
    expect(page.out).toMatch(new RegExp(`greenlight ${name}[ \\n]`)); // one that takes nothing ends its line there
    expect(page.out).toContain(SENTENCES.get(name));
    expect(await call(name, '--help')).toEqual(page);
  }
});

it('says what it does not know, and what has not been moved', async () => {
  const { call } = studio();
  expect(await call('bord')).toMatchObject({ code: 2, out: '', err: expect.stringMatching(/^There is no command `bord`\.\n\ngreenlight runs/) });
  expect(await call('board', '--all')).toEqual({
    code: 2, out: '', err: 'greenlight board: it does not know `--all`\ngreenlight board [add JOB PLACE MINUTES WHAT | JOB STAGE ...]\nMore: greenlight help board',
  });
  const missing = [...SENTENCES.keys()].find((name) => !existsSync(resolve(HOME, `${name}.ts`)));
  if (missing) expect(await call(missing)).toEqual({ code: 1, out: '', err: `\`greenlight ${missing}\` has not been moved here yet. The Python has it: python -m greenlight ${missing}` });
  expect(await call('version')).toMatchObject({ code: 0, out: expect.stringMatching(/^\d+\.\d+\.\d+$/) });
});

it('refuses with a sentence where no production is', async () => {
  const { call } = studio({ folder: resolve('/') });
  expect(await call('board')).toEqual({ code: 1, out: '', err: 'No greenlight.json here or above. Begin a production: greenlight init FOLDER' });
});

it('tells the maker of the shell what waits, once, beside the answer', async () => {
  const { call, put } = studio({ env: { GREENLIGHT_ME: 'rope-light' } });
  const event = (id: string, what: object) => `${JSON.stringify({ id, when: '2026-12-02T15:00:00', who: id.slice(0, -2), ...what })}\n`;
  put('studio/areas/harbour/first-boat/room/feed.jsonl', event('rope-light-1', { what: 'post', words: 'the rope goes first' }) + event('hull-1', { what: 'comment', of: 'rope-light-1', words: 'too fast' }));
  expect((await call('board')).err).toMatch(/^\n--- rope-light, this waits for you\. Open one: greenlight feed open rope-light ID\nhull commented on your .*\[rope-light-1\]$/);
  expect((await call('board')).err).toBe('');
});

it('is started by the name the package gives it, with node alone', () => {
  const program = resolve(import.meta.dirname, '../../..', packageFile.bin.greenlight);
  expect(readFileSync(program, 'utf8').startsWith('#!/usr/bin/env node\n')).toBe(true);
  expect(spawnSync(process.execPath, [program, '--version'], { encoding: 'utf8' })).toMatchObject({ status: 0, stdout: `${packageFile.version}\n`, stderr: '' });
});
