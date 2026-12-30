import { chmodSync, existsSync, mkdirSync, symlinkSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { NOW, studio } from './studio.ts';

const LONG_AGO = new Date(+new Date(NOW) - 10 * 86_400_000);
const SWEPT = 'studio/departments/production/open/swept.md';

/** A production with git, and `old` to lay a file that is old enough to go. */
function cluttered() {
  const made = studio({ run: spawn });
  const age = (name: string) => utimesSync(join(made.root, name), LONG_AGO, LONG_AGO);
  const old = (...names: string[]) => names.forEach((name) => { made.put(name, name); age(name); });
  const there = (name: string): boolean => existsSync(join(made.root, name));
  return { ...made, old, age, there };
}

it('removes only old scratch that nobody keeps, loves, names or chose', async () => {
  const { root, call, put, read, old, age, there } = cluttered();
  const may = ['cache/a.bin', 'cache/shots/b/c.png', 'cache/one.pngs'];
  const mustStay = ['cache/tracked.bin', 'cache/loved.png', 'cache/copy.png', 'cache/named/x.png', 'cache/one.png', 'cache/cut.mp4', 'cache/greenlight/own.json', 'cache/read-only.bin'];
  old(...may, ...mustStay);
  put('cache/young.bin', 'young');
  const pages = ['studio/knowledge/tides/thesis.md', 'studio/stock/sound/wet-rope/proof.png', 'studio/outside.bin', 'notes.md'];
  pages.forEach((name) => { if (!there(name)) put(name, name); age(name); });
  put('studio/vision/the-work.md', 'Kept: `cache/named/` and cache/one.png.');
  put('studio/vision/hearts.json', JSON.stringify([{ file: 'cache/loved.png', hash: '0', at: '2026-12-01 10:00', copy: 'cache/copy.png' }]));
  put('studio/vision/cut.json', '{"stands": {"a": "cache/cut.mp4"}}');
  chmodSync(join(root, 'cache/read-only.bin'), 0o444);
  expect(spawn('git', ['-C', root, 'init', '--quiet'])?.status).toBe(0);
  spawn('git', ['-C', root, 'add', 'cache/tracked.bin']);

  const looked = await call('sweep');
  expect(looked.out).toContain('files may go');
  expect([...may, ...mustStay].every(there)).toBe(true);
  expect(there(SWEPT)).toBe(false);

  const { out } = await call('sweep', '--do');
  const gone = process.platform === 'win32' ? may : [...may, 'cache/read-only.bin'];
  expect([...may, ...mustStay, 'cache/young.bin', ...pages].filter((name) => !there(name)).sort()).toEqual([...gone].sort());
  expect(out).toMatch(/1 files stay: git keeps it\n/);
  expect(out).toMatch(new RegExp(`${gone.length} removed$`));
  expect(there('cache/shots')).toBe(false);
  expect(read(SWEPT)).toMatch(new RegExp(`# Swept\\n\\n- 2026-12-02 16:00: \\d files, 0\\.0 MB\\n$`));
  chmodSync(join(root, 'cache/read-only.bin'), 0o666);
});

it('follows no link: what lies behind it stays, the link too', async () => {
  const { root, call, old, there } = cluttered();
  old('elsewhere/kept.bin', 'cache/a.bin');
  mkdirSync(join(root, 'elsewhere/empty'));
  symlinkSync(join(root, 'elsewhere'), join(root, 'cache/out'), 'junction');
  expect((await call('sweep', '--do')).out).toMatch(/^1 files may go[^]*1 removed$/);
  expect(['elsewhere/kept.bin', 'elsewhere/empty', 'cache/out/kept.bin', 'cache/a.bin'].map(there)).toEqual([true, true, true, false]);
});

it('does nothing at all where the film or the hearts cannot be read', async () => {
  const { call, put, old, there } = cluttered();
  old('cache/a.bin');
  for (const broken of ['{"stands": ', '[]', '{"stands": null}', '{"stands": {"a": 1}}']) {
    put('studio/vision/cut.json', broken);
    expect(await call('sweep', '--do')).toMatchObject({ code: 1, out: '', err: expect.stringContaining('nothing was removed') });
  }
  put('studio/vision/cut.json', '{}');
  put('studio/vision/hearts.json', '[{');
  expect((await call('sweep', '--do')).code).toBe(1);
  expect(there('cache/a.bin')).toBe(true);
});
