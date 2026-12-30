/** Hearts (hearts.md): the list, the writer with its copies, the route, and whose copy the shelf shows. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { hearts } from '../server/model/hearts.ts';
import { reader } from '../server/read/reader.ts';
import { given, parseHearts, taken, type HeartRow } from '../../core/formats/hearts.ts';
import { setHeart } from '../server/write/heart.ts';
import { giveVerdict } from '../server/write/verdict.ts';
import { pages } from '../shared/folders.ts';
import type { Heart } from '../shared/types.ts';
import { heartOf, placesOf, shownOf } from '../src/heart/hearts.ts';
import { settledBy, type Tap } from '../src/heart/pending.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
const HEARTS = pages.hearts;
const door: Door = { port: 0 };
const server = serve(context(f.root), door, join(f.root, 'page'));
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });
beforeEach(() => {
  rmSync(join(f.root, HEARTS), { force: true });
  rmSync(join(f.root, 'studio/output/hearts'), { recursive: true, force: true });
  f.put(DOOR, PNG);
});

const DOOR = 'studio/output/opening/quay-gate/door.png';
const MOVE = 'studio/output/opening/quay-gate/door.mp4';
const hashed = (data: Buffer) => createHash('sha1').update(data).digest('hex').slice(0, 12);
const rows = (): HeartRow[] => (existsSync(join(f.root, HEARTS)) ? JSON.parse(readFileSync(join(f.root, HEARTS), 'utf8')) : []);
const post = (body: unknown, headers: Record<string, string> = {}) => fetch(`http://127.0.0.1:${door.port}/api/heart`, {
  method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${door.port}`, ...headers } });

describe('the list', () => {
  const a: HeartRow = { file: 'a.png', hash: '1', at: 'then', copy: 'c/1.png' };
  it('gives one heart to a file as it looks, and another once it has changed', () => {
    expect(given([a], { ...a, at: 'later' })).toEqual([a]);
    expect(given([a], { ...a, hash: '2' })).toHaveLength(2);
  });
  it('takes back the one that is meant', () => {
    const two = [a, { ...a, hash: '2', copy: 'c/2.png' }];
    expect(taken(two, 'a.png', '2')).toEqual([a]);
    expect(taken(two, 'c/1.png')).toEqual([two[1]]);
    expect(taken(two, 'a.png', '3')).toEqual([]);
    expect(taken(two, 'b.png', '1')).toEqual(two);
  });
  it('a broken page is told and not read as empty', () => {
    expect(parseHearts('')).toEqual([]);
    expect(() => parseHearts('{')).toThrow();
    expect(() => parseHearts('[{"file":1}]')).toThrow();
  });
});

describe('the writer', () => {
  it('writes the file, its hash, the hour and a copy; the same again changes nothing', async () => {
    await setHeart(f.root, { file: DOOR, on: true }, new Date(2026, 11, 27, 4, 14));
    const row = { file: DOOR, hash: hashed(PNG), at: '2026-12-27 04:14', copy: `studio/output/hearts/${hashed(PNG)}.png` };
    expect(rows()).toEqual([row]);
    expect(readFileSync(join(f.root, row.copy))).toEqual(PNG);
    await setHeart(f.root, { file: DOOR, on: true });
    expect(rows()).toEqual([row]);
    expect(readdirSync(join(f.root, 'studio/output/hearts'))).toHaveLength(1);
  });
  it('taken back, the copy stays', async () => {
    await setHeart(f.root, { file: DOOR, on: true });
    await setHeart(f.root, { file: DOOR, on: false });
    await setHeart(f.root, { file: DOOR, on: false });
    expect(rows()).toEqual([]);
    expect(readdirSync(join(f.root, 'studio/output/hearts'))).toHaveLength(1);
  });
  it('drawn over, the heart belongs to the copy; through the copy it is taken back and given again', async () => {
    await setHeart(f.root, { file: DOOR, on: true });
    const [was] = rows();
    f.put(DOOR, 'another picture');
    const now = (hash: string) => hearts(reader(f.root), () => hash)[0];
    expect(now(hashed(Buffer.from('another picture')))).toEqual({ file: DOOR, at: was.at, copy: was.copy, same: false });
    await setHeart(f.root, { file: was.copy!, on: false });
    expect(rows()).toEqual([]);
    await setHeart(f.root, { file: was.copy!, on: true });
    expect(rows()).toMatchObject([{ file: DOOR, hash: was.hash, copy: was.copy }]);
  });
  it('a gone file can still lose its heart', async () => {
    await setHeart(f.root, { file: DOOR, on: true });
    rmSync(join(f.root, DOOR));
    expect(hearts(reader(f.root), () => undefined)[0].same).toBe(false);
    await setHeart(f.root, { file: DOOR, on: false });
    expect(rows()).toEqual([]);
  });
  it('a broken list is never written over', async () => {
    f.put(HEARTS, '[{');
    await expect(setHeart(f.root, { file: DOOR, on: true })).rejects.toThrow('broken');
    expect(readFileSync(join(f.root, HEARTS), 'utf8')).toBe('[{');
  });
  it('a verdict of loved gives the heart, another does not take it', async () => {
    const say = (grade: 'loved' | 'mixed') => giveVerdict(f.root, { file: DOOR, kind: 'opening', grade, words: 'so', title: 'door', about: '' });
    await say('mixed');
    expect(rows()).toEqual([]);
    await say('loved');
    expect(rows()).toHaveLength(1);
    await say('mixed');
    expect(rows()).toHaveLength(1);
  });
});

describe('the route', () => {
  it('sets it, and the state says so', async () => {
    expect((await post({ file: MOVE, on: true })).status).toBe(200);
    const state = await (await fetch(`http://127.0.0.1:${door.port}/api/state`)).json();
    expect(state.hearts).toMatchObject([{ file: MOVE, same: true }]);
    expect((await post({ file: MOVE, on: false })).status).toBe(200);
    expect(rows()).toEqual([]);
  });
  it.each(['../outside.png', 'studio/../../outside.png', 'C:/outside.png', '/outside.png', '..\\outside.png', 'studio/vision/notes.md', '', 7])('refuses %s', async (file) => {
    expect((await post({ file, on: true })).status).toBe(400);
    expect((await post({ file, on: false })).status).toBe(400);
    expect(rows()).toEqual([]);
  });
  it('refuses a file that is not there, and an answer that is neither on nor off', async () => {
    expect((await post({ file: 'studio/none.png', on: true })).status).toBe(400);
    expect((await post({ file: DOOR })).status).toBe(400);
    expect(rows()).toEqual([]);
  });
  it('refuses another Origin, and none', async () => {
    expect((await post({ file: DOOR, on: true }, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post({ file: DOOR, on: true }, { origin: '' })).status).toBe(403);
    expect(rows()).toEqual([]);
  });
});

describe('the page', () => {
  const all: Heart[] = [{ file: 'a.png', at: '2026-12-27 04:14', copy: 'c/1.png', same: false }, { file: 'b.png', at: '2026-12-26 10:00', same: true }];
  it('a heart is on for the file as it looks now, and for the copy', () => {
    expect(['a.png', 'c/1.png', 'b.png', 'x.png'].map((p) => !!heartOf(all, p))).toEqual([false, true, true, false]);
  });
  it('the shelf shows the file, else the copy, else nothing', () => {
    expect(shownOf(all[1])).toBe('b.png');
    expect(shownOf(all[0])).toBe('c/1.png');
    expect(shownOf({ file: 'a.png', at: '', same: false })).toBeUndefined();
  });
  it('the menu names each scene once, in the order of the film, and the rest last', () => {
    const scene = (id: string) => ({ id, name: id.toUpperCase() });
    expect(placesOf([undefined, scene('two'), scene('one'), scene('two')], ['one', 'two', 'three'])).toEqual([scene('one'), scene('two'), { id: 'other', name: 'Not of one scene' }]);
  });
  it('a tap stands until the server says the same, and an older list does not undo it', () => {
    const taps = new Map<string, Tap>([['a', { on: true, taken: 1000 }], ['b', { on: true }], ['c', { on: false, taken: 1000 }]]);
    expect([...settledBy(taps, (p) => p === 'c', 2000).keys()]).toEqual(['a', 'b', 'c']);
    expect([...settledBy(taps, (p) => p === 'a', 2000).keys()]).toEqual(['b']);
    expect([...settledBy(taps, (p) => p === 'c', 60_000).keys()]).toEqual(['b']);
  });
});
