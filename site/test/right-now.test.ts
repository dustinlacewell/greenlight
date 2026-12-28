import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { countIn, readTicket, readyAt, said, talksFor, workWords } from '../server/model/right-now-words.ts';
import { rightNow } from '../server/read/right-now.ts';
import { closes } from '../server/read/right-now-disk.ts';

const MIN = 60_000;
const NOW = new Date(2026, 11, 27, 0, 30).getTime();
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(40), Buffer.from('0000000049454e44ae426082', 'hex')]);
const DEAD = 2 ** 30;
let root: string;
function put(path: string, body: string | Buffer, ts = NOW) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), body);
  utimesSync(join(root, path), ts / 1000, ts / 1000);
}
const ticket = (n: string, what: string, more: object = {}) =>
  put(`cache/gpu_queue/${n}.ticket`, JSON.stringify({ who: 'market', what, pid: process.pid, came: (NOW - 10 * MIN) / 1000, ...more }).padEnd(1500));
const board = (...rows: string[]) => put('studio/departments/production/open/board.md',
  ['| scene | stage | who | began | minutes | what it must hand over |', '|---|---|---|---|---|---|', ...rows].join('\n'));

beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'right-now-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

test('an empty film folder: nobody works, nothing is rendered', async () => {
  const now = await rightNow(root, NOW);
  expect(now).toMatchObject({ makers: [], card: { waits: [] } });
  expect(now.card.holder).toBeUndefined();
  expect(now.card.outside).toBeUndefined();
});

test('the film on the card shows its newest whole picture, never one half written', async () => {
  put('studio/areas/market/stroll/build/shuts/frames/0001.png', PNG, NOW - 3 * MIN);
  put('studio/areas/market/stroll/build/shuts/frames/0002.png', PNG, NOW - 2 * MIN);
  put('studio/areas/market/stroll/build/shuts/frames/0003.png', PNG.subarray(0, 30), NOW - MIN);
  ticket('1', 'stroll shuts, film', { since: (NOW - 5 * MIN) / 1000 });
  const { card } = await rightNow(root, NOW);
  expect(card.holder?.picture?.path).toBe('studio/areas/market/stroll/build/shuts/frames/0002.png');
});

test('the ticket of a program that has ended is nobody', async () => {
  ticket('1', 'stroll shuts', { pid: DEAD, since: NOW / 1000 });
  ticket('2', 'stroll page');
  const { card, makers } = await rightNow(root, NOW);
  expect(card.holder).toBeUndefined();
  expect(card.waits.map((w) => w.name)).toEqual(['Stroll page']);
  expect(makers).toMatchObject([{ what: 'Stroll page', card: 'waits' }]);
});

test('a program tells of itself in cache/now', async () => {
  put('studio/areas/harbour/a/1.png', PNG);
  ticket('1', 'x', { since: NOW / 1000 });
  put('cache/now/fall.json', JSON.stringify({ pid: process.pid, film: 'The fall', done: 12, of: 90, picture: 'studio/areas/harbour/a/1.png' }));
  expect((await rightNow(root, NOW)).card.holder).toMatchObject({ name: 'The fall', done: 12, of: 90, picture: { path: 'studio/areas/harbour/a/1.png' } });
});

test('a lock without a name counts as a stranger only when it stays', async () => {
  put('cache/gpu_long.lock', '', NOW - 2000);
  expect((await rightNow(root, NOW)).card.outside).toBeUndefined();
  put('cache/gpu_long.lock', '', NOW - MIN);
  expect((await rightNow(root, NOW)).card.outside).toBe(true);
});

test('a maker of the board gets the folder its words name, and the hour of its last change', async () => {
  put('studio/departments/timber/department.md', '# Timber\n');
  put('studio/output/opening/timber/1.png', PNG, NOW - 25 * MIN);
  put('studio/output/opening/chain/1.png', PNG, NOW - MIN);
  board('| opening | look | timber maker: the wall as timber | 12-27 00:00 | 20 | stills |');
  const [m] = (await rightNow(root, NOW)).makers;
  expect(m).toMatchObject({ what: 'The wall as timber', hands: 'Stills', dept: 'Timber', sign: NOW - 25 * MIN, picture: { path: 'studio/output/opening/timber/1.png' } });
});

test('small readings', () => {
  expect(closes(PNG.subarray(-16), 'a.png')).toBe(true);
  expect(closes(PNG.subarray(0, 16), 'a.png')).toBe(false);
  expect(readTicket('1', '{"who":"a"')).toBeUndefined();
  expect(countIn('3 of 9\n4 of 9 done')).toEqual({ done: 4, of: 9 });
  expect(countIn('12 of 9')).toBeUndefined();
  expect(readyAt([1, 2, 3].map((m) => NOW - m * MIN), 5, NOW)).toBeUndefined();
  expect(readyAt([4, 3, 2, 1].map((m) => NOW - m * MIN), 5, NOW)).toBe(NOW + 5 * MIN);
  expect(said('the patron: a list (A182): a yes of 23:58')).toBe('A list');
  const row = { scene: 'market', stage: 'look', who: 'four builders', began: NOW, limit: 60, due: 'films', closed: false };
  expect(workWords(row, { title: 'Stroll builder: the fog shuts' })).toEqual({ what: 'The fog shuts' });
  expect(workWords({ ...row, stage: 'handbook' }).what).toBe('Writes the handbooks');
  expect(talksFor(row, [], new Set())).toEqual([]);
});
