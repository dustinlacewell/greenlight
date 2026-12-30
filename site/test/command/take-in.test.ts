import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PAGE = '---\nwhat: how ropes go tight\nstate: argued\nbasis: seen\nfrom: a kit\n---\n# Ropes\n';
const LIST = 'studio/stock/kits/harbour-kit.json';
const CARD = 'studio/stock/rope/card.md';

function kitted() {
  const made = studio();
  const kit = (more: object = {}) => made.put('kit/kit.json', JSON.stringify({ name: 'harbour-kit', version: '1', stock: ['rope'], departments: { sound: ['ropes.md'] }, ...more }));
  kit();
  made.put('kit/rope/card.md', PAGE);
  made.put('kit/rope/rope.bin', 'bytes');
  made.put('kit/ropes.md', PAGE);
  return { ...made, kit, there: (name: string): boolean => existsSync(join(made.root, name)) };
}

it('looks without writing, takes in, and writes over nothing that was changed here', async () => {
  const { call, put, read, kit, there } = kitted();
  expect((await call('take-in', 'kit', '--look')).out).toMatch(/This would happen.*\n {2}studio\/stock\/ would get 2 files: rope\n/);
  expect([CARD, LIST].map(there)).toEqual([false, false]);
  expect(await call('take-in', 'kit')).toMatchObject({ code: 0, out: expect.stringContaining('It is taken in.') });
  expect(read('studio/departments/sound/handbook/ropes.md')).toBe(PAGE);
  expect((await call('take-in', 'kit')).out).toContain('Everything of it is there already.');
  put(CARD, 'mine');
  put('kit/rope/card.md', `${PAGE}newer\n`);
  put('kit/rope/rope.bin', 'newer bytes');
  kit({ version: '2', departments: {} });
  const { code, out } = await call('take-in', 'kit');
  expect(code).toBe(1);
  expect(out).toMatch(/version 2 \(you had 1\)[^]*1 file of these replaced[^]*LEFT ALONE: 1 file\n {2}studio\/stock\/rope\/card\.md: you have changed it[^]*NO LONGER IN THE KIT[^]*ropes\.md/);
  expect([read(CARD), read('studio/stock/rope/rope.bin')]).toEqual(['mine', 'newer bytes']);
  expect(Object.keys(JSON.parse(read(LIST)).files)).toEqual(['departments/sound/handbook/ropes.md', 'stock/rope/card.md', 'stock/rope/rope.bin']);
});

it('follows no link, neither out of the kit nor out of the production', async () => {
  const { root, call, put, there } = kitted();
  mkdirSync(join(root, 'elsewhere'));
  symlinkSync(join(root, 'elsewhere'), join(root, 'kit/rope/out'), 'junction');
  expect((await call('take-in', 'kit')).err).toBe('rope/out is a link. A kit holds its files itself: put a true copy there.');
  const second = kitted();
  mkdirSync(join(second.root, 'elsewhere'));
  second.put('studio/stock/kits/other.json', '{}');
  symlinkSync(join(second.root, 'elsewhere'), join(second.root, 'studio/stock/rope'), 'junction');
  expect((await second.call('take-in', 'kit')).err).toMatch(/card\.md leads out of .*stock through a link\.$/);
  expect([there(CARD), second.there('elsewhere/card.md'), second.there(LIST)]).toEqual([false, false, false]);
  put('kit/kit.json', '{"name": "x", "stock": ["../up"]}');
  expect((await call('take-in', 'kit')).err).toBe('kit.json names `../up` under `stock`, and that leads out of the kit');
});
