import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { fresh } from './fresh.ts';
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

it('leaves alone what has the name of one of its files, and says where a department is missing', async () => {
  const { call, put, read, kit, there } = kitted();
  put(CARD, 'mine');
  kit({ departments: { umbrellas: ['ropes.md'] } });
  const { code, out } = await call('take-in', 'kit');
  expect(code).toBe(1);
  expect(out).toContain('studio/stock/rope/card.md: something of yours has this name');
  expect(out).toContain('greenlight new department umbrellas');
  expect([read(CARD), there('studio/stock/rope/rope.bin'), there('studio/departments/umbrellas')]).toEqual(['mine', true, false]);
  expect(Object.keys(JSON.parse(read(LIST)).files)).toEqual(['stock/rope/rope.bin']);
});

it('takes line ends for no change, takes up a run that broke off, and refuses a list it cannot read', async () => {
  const { call, put, read } = kitted();
  await call('take-in', 'kit');
  put(CARD, PAGE.replaceAll('\n', '\r\n'));
  put('kit/rope/card.md', `${PAGE}newer\n`);
  expect(await call('take-in', 'kit')).toMatchObject({ code: 0, out: expect.stringContaining('replaced an older one') });
  expect(read(CARD)).toBe(`${PAGE}newer\n`);
  put(LIST, '{"files"');
  expect(await call('take-in', 'kit')).toMatchObject({ code: 1, err: expect.stringContaining('cannot be read') });
});

it('names a page that others cannot use', async () => {
  const { call, put } = kitted();
  put('kit/ropes.md', '# Ropes\n');
  expect(await call('take-in', 'kit', '--look')).toMatchObject({ code: 1, out: expect.stringContaining('studio/departments/sound/handbook/ropes.md has no head') });
});

it.each([
  ['sends two files to departments/sound/handbook/ropes.md', { departments: { sound: ['ropes.md', 'other/ropes.md'] } }],
  ['it is not in the kit', { stock: ['thunder'] }],
  ['end with .md', { departments: { sound: ['rope/rope.bin'] } }],
  ['keeps its lists', { stock: ['kits'] }],
  ['names nothing', { stock: [], departments: {} }],
])('refuses a whole kit: %s', async (words, more) => {
  const { call, put, kit, there } = kitted();
  put('kit/other/ropes.md', `${PAGE}another\n`);
  kit(more);
  expect(await call('take-in', 'kit')).toMatchObject({ code: 1, err: expect.stringContaining(words) });
  expect(there(CARD)).toBe(false);
});

it('in a fresh production the crew knows it at once, and the kit may name the next step', async () => {
  const { root, put, yes, no, handed } = await fresh();
  const kit = join(root, '../handed over');
  const lay = (name: string, text: string): string => put(`../handed over/${name}`, text);
  const describeKit = (more: object = {}): string => lay('kit.json', JSON.stringify({ name: 'weather', what: 'rain', version: '1', stock: ['sound', 'make.py'], departments: { camera: ['guides/walking.md'], sound: ['guides/drizzle.md'] }, not: ['sound/sketches', '*.wav'], ...more }));
  const page = (what: string): string => `---\nwhat: ${what}\nstate: raw\nbasis: computed\nfrom: an invented kit\n---\n# A page\n\nNear drops one by one.\n`;
  lay('sound/tin-roof/card.md', page('drizzle on a tin roof, drop by drop'));
  for (const name of ['sound/sketches/old.py', 'sound/take.wav', 'sound/__pycache__/drops.pyc', 'sound/.hidden', 'README.md']) lay(name, 'stays behind');
  lay('make.py', 'raise SystemExit("a kit is never run")\n');
  lay('guides/walking.md', page('how a camera walks beside somebody in the drizzle'));
  lay('guides/drizzle.md', page('how drizzle sounds under an umbrella'));
  describeKit({ next: 'listen to\nthe \x1b[31mroof' });
  const said = await yes('take-in', kit);
  for (const wanted of ['studio/stock/ got 2 files: make.py, sound', 'studio/departments/ got 2 pages for camera, sound', 'Next: listen to the ?[31mroof\n']) expect(`${said}\n`).toContain(wanted);
  expect(existsSync(join(root, 'studio/stock/sound/sketches'))).toBe(false);
  expect(await yes('find', 'drizzle on a tin roof')).toContain('studio/stock/sound/tin-roof/card.md');
  await yes('new', 'piece', 'opening/umbrella', 'Somebody waits under an umbrella.');
  const whole = await handed('walk', 'opening/umbrella', 'camera');
  expect(whole).toContain('  how a camera walks beside somebody in the drizzle');
  expect(whole).not.toContain('handbook/drizzle.md');

  describeKit({ departments: { umbrellas: ['guides/walking.md'] } });
  expect(await no('take-in', kit)).toContain('greenlight new department umbrellas');
  await yes('new', 'department', 'umbrellas', 'Who stays dry?');
  expect(await yes('take-in', kit)).toContain('got 1 page for umbrellas');
});

it('goes where the folders of this production lie', async () => {
  const { call, put, read, there } = kitted();
  put('greenlight.json', JSON.stringify({ ...JSON.parse(read('greenlight.json')), paths: { stock: 'parts', departments: 'crew' } }));
  put('crew/sound/department.md', PAGE);
  expect((await call('take-in', 'kit')).out).toContain('look for it from parts/');
  expect(['parts/rope/card.md', 'crew/sound/handbook/ropes.md'].map(there)).toEqual([true, true]);
});

it('a file stands where it needs a folder, or a folder where it has a file: both are left alone', async () => {
  const one = kitted(), two = kitted();
  one.put('studio/stock/rope', 'mine');
  expect(await one.call('take-in', 'kit')).toMatchObject({ code: 1, out: expect.stringContaining('LEFT ALONE: 2 files') });
  expect(one.read('studio/stock/rope')).toBe('mine');
  mkdirSync(join(two.root, CARD), { recursive: true });
  expect(await two.call('take-in', 'kit')).toMatchObject({ code: 1, out: expect.stringContaining(`${CARD}: something of yours`) });
});

it('hides no page of the shared craft', async () => {
  const { env, root, put, no, there } = await fresh();
  put('../craft/production/department.md', PAGE);
  put('../craft/production/handbook/house-rules.md', PAGE);
  env['GREENLIGHT_CRAFT'] = join(root, '../craft');
  put('../kit/house-rules.md', PAGE);
  put('../kit/kit.json', JSON.stringify({ name: 'other', version: '1', departments: { production: ['house-rules.md'] } }));
  expect(await no('take-in', join(root, '../kit'))).toContain('the shared craft has a page of this name');
  expect(there('studio/departments/production/handbook/house-rules.md')).toBe(false);
});

it('believes no list that it cannot read, and takes nothing for a kit that is none', async () => {
  const { call, put, root, there } = kitted();
  for (const broken of ['{"files": {"stock": "1"}}', '[]', '{"files": {"../x": "1"}}', '{"files": 3}']) {
    put(LIST, broken);
    expect((await call('take-in', 'kit')).err).toContain('cannot be read');
  }
  put('kit/kit.json', '{');
  expect((await call('take-in', 'kit')).err).toContain('not valid JSON');
  rmSync(join(root, 'kit/kit.json'));
  expect((await call('take-in', 'kit')).err).toContain('it is no kit');
  expect((await call('take-in', 'kit/kit.zip')).err).toContain('no such folder');
  expect(there(CARD)).toBe(false);
});

it.each([['../secret.md'], ['rope/../../secret.md'], ['/etc/hosts'], ['C:secret.md']])('refuses a path that leads out: %s', async (path) => {
  const { call, put, kit, there } = kitted();
  put('secret.md', 'not yours');
  for (const more of [{ stock: [path] }, { departments: { sound: [path] } }]) {
    kit(more);
    expect((await call('take-in', 'kit')).err).toContain('leads out of the kit');
  }
  expect(there(CARD)).toBe(false);
});

it.each([
  ['is no name of a department', { departments: { '../camera': ['ropes.md'] } }],
  ['not every system allows', { stock: ['..\\secret.md'] }],
  ['needs a `name`', { name: '../weather' }],
  ['must be a list', { stock: 'rope' }],
])('refuses a whole kit: %s', async (words, more) => {
  const { call, kit, there } = kitted();
  kit(more);
  expect(await call('take-in', 'kit')).toMatchObject({ code: 1, err: expect.stringContaining(words) });
  expect(there(CARD)).toBe(false);
});
