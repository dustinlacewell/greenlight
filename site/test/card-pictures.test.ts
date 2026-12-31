import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { CameOut, Shot } from '../shared/effort.ts';
import { cameOut, cardOf, readTurns } from '../server/model/card-page.ts';
import { answersTo, bestFirst, jobKey, readNotes, sureness, workFolder, type Note } from '../server/model/card-pictures.ts';
import { joiner } from '../server/model/effort-join.ts';
import { cardNotes, workFiles, workFolders } from '../server/read/card-notes.ts';
import { byPicture } from '../src/cooking/words.ts';
import { useFolders } from '../shared/folders.ts';

const NOW = new Date(2026, 11, 28, 3, 40).getTime();
const at = (hour: number, minute: number, second = 0) => new Date(2026, 11, 28, hour, minute, second).getTime();
const join0 = joiner([], []);
const LOG = [
  '12-28 03:12  opening-full opening at full size, pictures 1800 to 1919, about 3 min waited   617 s, held   166 s  done',
  '12-28 03:20  rendering  long pier, looks: rendering-head waited   133 s, held    70 s  done',
  '12-28 03:25  arrival    speed: solver, bundles 0, 20 s waited   262 s, held    29 s  done'].join('\n');
const turns = readTurns(LOG, new Date(NOW));
const note = (ts: number, who: string, what: string, path: string): Note => ({ ts, who, what, path });
const byJob = (...all: Note[]) => new Map(all.map((n) => [jobKey(n.who, n.what), all.filter((x) => jobKey(x.who, x.what) === jobKey(n.who, n.what))]));
const still = (path: string): Shot => ({ path, mtime: 1, kind: /mp4$/.test(path) ? 'video' : 'image' });
const faces = (rows: CameOut[]) => rows.map((r) => r.face?.path);

test('a row shows the picture the job noted, also where the log runs a long name and the job together', () => {
  const head = 'long pier, looks: rendering-head';
  const notes = byJob(
    note(at(3, 11), 'opening-full', 'opening at full size, pictures 1800 to 1919, about 3 min', 'cache/_opening-full-size/a.png'),
    note(at(3, 19, 30), 'rendering', head, 'cache/_w/new.png'), note(at(3, 19, 20), 'rendering', head, 'cache/_w/old.png'),
    note(at(1, 0), 'arrival', 'speed: solver, bundles 0, 20 s', 'cache/_w/from-a-turn-before.png'));
  const rows = cameOut({ now: NOW, card: { waits: [] }, turns, files: [], notes, shot: still, join: join0 });
  expect(faces(rows)).toEqual([undefined, 'cache/_w/new.png', 'cache/_opening-full-size/a.png']);
  // the newest is gone: the one before it
  expect(faces(cameOut({ now: NOW, card: { waits: [] }, turns, files: [], notes, shot: (p) => (/new/.test(p) ? undefined : still(p)), join: join0 }))[1]).toBe('cache/_w/old.png');
});

test('a result goes before what lies in a cache, a film before its single pictures', () => {
  const n = (path: string, ts: number) => note(ts, '', '', path);
  expect(bestFirst([n('cache/a/9.png', 9), n('cache/a.mp4', 3), n('studio/output/s.png', 2), n('studio/output/f.mp4', 1)]).map((x) => x.path))
    .toEqual(['studio/output/f.mp4', 'studio/output/s.png', 'cache/a.mp4', 'cache/a/9.png']);
});

test('without a note: never the picture of another shot, nor one whose name speaks of another job', () => {
  const folders = ['long-pier-rendering', 'opening-full-size', 'jetty-arrival', 'jetty-rendering'];
  const sure = (who: string, what: string, path: string) => sureness(who, what, path, folders) > 0;
  const full = 'opening at full size, pictures 1800 to 1919, about 3 min';
  expect(sure('opening-full', full, 'studio/output/opening/long-pier/rendering-17-the-look-at-98.png')).toBe(false);
  expect(sure('opening-full', full, 'cache/_opening-full-size/small/door-small-3.mp4')).toBe(false);
  expect(sure('opening-full', full, 'cache/_opening-full-size/a1.png')).toBe(true);
  expect(sure('rendering', 'long pier, looks: rendering-head', 'cache/_long-pier-rendering/rendering-head.png')).toBe(true);
  expect(sure('rendering', 'long pier, looks: rendering-head', 'cache/_long-pier-rendering/rendering-field.png')).toBe(false);
  expect(sure('rendering', 'long pier, moving: sketch-2', 'cache/_long-pier-rendering/sketch-1/0059.png')).toBe(false);
  expect(sure('light-2', 'long pier, looks: light-2-head', 'studio/output/opening/long-pier/wave-13-the-river-goes-on.png')).toBe(false);
  // in the folder of another maker of the same work, only by its full name
  expect(sure('light-2', 'long pier, looks: light-2-head', 'cache/_long-pier-rendering/light-2-head-01.png')).toBe(true);
  expect(sure('light-2', 'long pier, looks: light-2-head', 'cache/_long-pier-rendering/wall-02.png')).toBe(false);
  expect(sure('light-2', 'long pier, looks: light-2-head', 'cache/_long-pier-rendering/light-2.png')).toBe(false);
  // a speed test is not given what lands beside it
  expect(sure('arrival', 'speed: solver 2, every launch timed, 20 s', 'cache/_jetty-arrival/a.mp4')).toBe(false);
  expect(sure('arrival', 'arrival, the flood', 'cache/_jetty-arrival/a.mp4')).toBe(true);
  // the only folder that ends with the maker's name
  expect(answersTo('arrival', 'arrival, the flood', folders)).toEqual(['jetty-arrival']);
  expect(answersTo('rendering', 'the tide turns', folders)).toEqual([]);
});

test('a picture that two rows could claim alike is given to neither', () => {
  const two = readTurns(['12-28 03:15  arrival    arrival, the white             waited   558 s, held    56 s  done',
    '12-28 03:16  arrival    arrival, the flood             waited   602 s, held    74 s  done'].join('\n'), new Date(NOW));
  const got = (path: string) => faces(cameOut({ now: NOW, card: { waits: [] }, turns: two, files: [{ path, mtime: at(3, 15, 30), kind: 'image' }], folders: ['jetty-arrival'], join: join0 }));
  expect(got('cache/_jetty-arrival/f3.png')).toEqual([undefined, undefined]);
  expect(got('cache/_jetty-arrival/flood.png')).toEqual(['cache/_jetty-arrival/flood.png', undefined]);
});

test('once jobs take notes, a name that says nothing is no longer enough', () => {
  const one = readTurns('12-28 03:16  arrival    arrival, the flood             waited   602 s, held    74 s  done', new Date(NOW));
  const files: Shot[] = [{ path: 'cache/_jetty-arrival/f3.png', mtime: at(3, 16), kind: 'image' }];
  const got = (notes: Map<string, Note[]>) => faces(cameOut({ now: NOW, card: { waits: [] }, turns: one, files, folders: ['jetty-arrival'], notes, shot: still, join: join0 }))[0];
  expect(got(byJob(note(at(3, 30), 'x', 'y', 'z.png')))).toBe('cache/_jetty-arrival/f3.png');
  expect(got(byJob(note(at(3, 0), 'x', 'y', 'z.png')))).toBeUndefined();
});

test('a film that is developed after the turn counts only when it bears the full name of the job', () => {
  const one = readTurns('12-28 03:20  rendering  jetty, joined film: the-way-1 waited   317 s, held   121 s  done', new Date(NOW));
  const got = (path: string, when: number) => faces(cameOut({ now: NOW, card: { waits: [] }, turns: one, files: [{ path, mtime: when, kind: 'image' }], folders: ['jetty-2-rendering'], join: join0 }))[0];
  expect(got('cache/_jetty-2-rendering/the-way-1/0784.png', at(3, 30))).toBe('cache/_jetty-2-rendering/the-way-1/0784.png');
  expect(got('cache/_jetty-2-rendering/g1.png', at(3, 30))).toBeUndefined();
  expect(got('cache/_jetty-2-rendering/the-way-1/0784.png', at(3, 55))).toBeUndefined();
});

test('a film on the card is shown as a film', () => {
  const holder = { key: '1', name: 'x', since: NOW, picture: { path: 'cache/_w/a.mp4', mtime: 1 } };
  expect(cardOf({ now: NOW, card: { holder, waits: [] }, turns: [], files: [], join: join0 }).now!.face!.kind).toBe('video');
});

test('the page of notes is read on from where the last look ended; the last job that wrote a path has it', async () => {
  const root = mkdtempSync(join(tmpdir(), 'card-notes-'));
  try {
    expect((await cardNotes(root)).size).toBe(0);
    mkdirSync(join(root, 'cache/gpu_queue'), { recursive: true });
    mkdirSync(join(root, 'cache/_mine/deep'), { recursive: true });
    mkdirSync(join(root, 'cache/huge'));
    writeFileSync(join(root, 'cache/_mine/deep/a.png'), 'x');
    const page = join(root, 'cache/gpu_queue/made.jsonl');
    const line = (who: string, path: string) => `${JSON.stringify({ ts: Date.now() / 1000, pid: 1, who, what: 'ü', path })}\n`;
    const half = line('b', 'y.png');
    writeFileSync(page, line('a', 'x.png') + 'not a line\n' + half.slice(0, 20));
    expect([...(await cardNotes(root)).keys()]).toEqual(['a ü']);
    appendFileSync(page, half.slice(20) + line('b', 'x.png'));
    const jobs = await cardNotes(root);
    expect([...jobs.keys()]).toEqual(['b ü']);
    expect(jobs.get('b ü')!.map((n) => n.path).sort()).toEqual(['x.png', 'y.png']);
    expect(await workFolders(root)).toEqual(['mine']);
    expect((await workFiles(root, ['mine'])).map((f) => f.path)).toEqual(['cache/_mine/deep/a.png']);
  } finally { rmSync(root, { recursive: true, force: true }); }
  expect(readNotes('{"ts":"no"}\n{}')).toEqual([]);
});

test('the working folders are those of the cache the production names', async () => {
  const root = mkdtempSync(join(tmpdir(), 'card-notes-'));
  try {
    useFolders({ cache: 'scratch/pile' });
    mkdirSync(join(root, 'scratch/pile/_mine'), { recursive: true });
    mkdirSync(join(root, 'cache/_other'), { recursive: true });
    expect(await workFolders(root)).toEqual(['mine']);
    expect([workFolder('scratch/pile/_mine/a.png'), workFolder('cache/_other/a.png'), workFolder('scratch/pile/_mine')]).toEqual(['mine', undefined, undefined]);
  } finally { useFolders(); rmSync(root, { recursive: true, force: true }); }
});

test('work without a picture stands apart, and each part keeps its order', () => {
  const row = (key: string, face?: Shot): CameOut => ({ key, name: key, ts: 0, seconds: 1, face });
  const { shown, without } = byPicture([row('a', still('a.png')), row('b'), row('c', still('c.png')), row('d')]);
  expect([shown.map((r) => r.key), without.map((r) => r.key)]).toEqual([['a', 'c'], ['b', 'd']]);
});
