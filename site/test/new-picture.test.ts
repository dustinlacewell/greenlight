/** A picture that somebody lays into a new folder is on the site at once, and can be opened, marked and answered, though no list names the folder. */
import { readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { eye } from '../server/read/right-now-disk.ts';
import { dayOf, type Behind, type HistoryDay, type HistoryMedia } from '../shared/history.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
// The fixture's talk names hours only, so its file dates it. Written now, its 02:58 would from 02:48 lie just ahead of the clock, newer than any new picture.
const written = new Date(2026, 11, 2, 12);
utimesSync(join(f.root, 'studio/areas/opening/quay-gate/talk.md'), written, written);
const door: Door = { port: 0 };
const server = serve(context(f.root), door, f.root);
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });

function ask(path: string, post?: unknown): Promise<{ status: number; body: string }> {
  const local = `127.0.0.1:${door.port}`;
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: door.port, path, method: post ? 'POST' : 'GET', headers: { host: local, ...(post ? { 'content-type': 'application/json', origin: `http://${local}` } : {}) } }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => done({ status: res.statusCode!, body }));
    });
    req.on('error', fail);
    req.end(post && JSON.stringify(post));
  });
}
const told = async <T>(path: string): Promise<T> => JSON.parse((await ask(path)).body);
const today = `/api/history/${dayOf(Date.now())}`;
const lay = (name: string) => { const path = `studio/output/nowhere/a-folder-nobody-named/${name}`; f.put(path, PNG); return path; };
/** The server keeps what it has read a few seconds, so a new picture is asked for until it is there: never as long as a minute. */
const until = <T>(look: () => Promise<T | undefined>): Promise<T> => expect.poll(look, { timeout: 15_000, interval: 300 }).toBeTruthy().then(async () => (await look())!);

it('is in History and in Media, opens, and takes a mark, words and a verdict', async () => {
  await told<HistoryDay>(today);
  const path = lay('ranges.png');
  const row = await until(async () => (await told<HistoryDay>(today)).rows.find((r) => r.files.some((s) => s.path === path)));
  expect((await told<HistoryDay>(today)).rows.at(-1)!.key).toBe(row.key);
  expect((await told<HistoryMedia>(`${today}/media`)).media[0].path).toBe(path);
  expect((await told<Behind>(`${today}/row?key=${encodeURIComponent(row.key)}`)).files!.map((s) => s.path)).toContain(path);
  expect((await ask(`/api/file?p=${path}`)).status).toBe(200);
  expect((await ask('/api/note', { id: 'film', words: 'this ridge', x: 0.5, y: 0.5, file: path })).status).toBe(200);
  expect(readFileSync(join(f.root, 'studio/vision/notes.md'), 'utf8')).toContain(`this ridge [on \`${path}\`]`);
  expect((await ask('/api/verdict', { file: path, kind: 'film', grade: 'refused', words: 'thumbs down', title: 'ranges', about: '' })).body).toBe('{}');
  const day = await told<HistoryDay>(today);
  expect(day.rows.find((r) => r.grade === 'refused')?.files[0].path).toBe(path);
}, 60_000);

it('a crowded hour tells how many there are, and all are one press away', async () => {
  const all = Array.from({ length: 12 }, (_, i) => lay(`more-${'abcdefghijkl'[i]}.png`));
  const row = await until(async () => (await told<HistoryDay>(today)).rows.find((r) => r.what === 'made' && (r.of ?? 0) >= 12));
  const behind = await told<Behind>(`${today}/row?key=${encodeURIComponent(row.key)}`);
  expect(behind.files!.length).toBe(row.of);
  for (const path of all) expect(behind.files!.map((s) => s.path)).toContain(path);
}, 60_000);

it('a picture that was empty when it was first seen is seen again when it is written', async () => {
  f.put('studio/areas/x/half.png', Buffer.alloc(0));
  const look = eye(f.root, ['studio/areas/x']);
  await look.look();
  expect(look.files('studio/areas/x')[0].size).toBe(0);
  writeFileSync(join(f.root, 'studio/areas/x/half.png'), PNG);
  await look.look();
  await look.recent();
  expect(look.files('studio/areas/x')[0].size).toBe(PNG.length);
});
