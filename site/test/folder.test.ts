/** "Show in Explorer": the right command and the right words, only for files of the film, and only for one who sits at this machine. */
import { realpathSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import { fromHere, type Door } from '../server/http/guard.ts';
import { folderCommand } from '../server/computer/folder.ts';
import { browserName } from '../src/things/browser-name.ts';
import { fixture } from './fixture.ts';

const f = fixture();
const PICTURE = 'studio/output/opening/quay-gate/door.png';
const shown: string[] = [];
const door: Door = { port: 0, password: 'a long enough word' };
const server = serve(context(f.root, async (full) => { shown.push(full); }), door);
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });

const press = (file: unknown, more: Record<string, string> = {}) => new Promise<number>((done, fail) => {
  const host = more.host ?? `127.0.0.1:${door.port}`;
  const req = request({ host: '127.0.0.1', port: door.port, path: '/api/folder', method: 'POST',
    headers: { host, origin: `http://${host}`, 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`me:${door.password}`).toString('base64')}`, ...more } },
  (res) => { res.resume(); done(res.statusCode!); });
  req.on('error', fail);
  req.end(JSON.stringify({ file }));
});

it('marks the file in the file browser, blanks and commas in its name too', () => {
  expect(folderCommand('win32', 'D:\\a film\\one, two.mp4')).toEqual({ program: 'explorer.exe', args: ['/select,"D:\\a film\\one, two.mp4"'], asIs: true });
  expect(folderCommand('darwin', '/a/b.mp4')).toEqual({ program: 'open', args: ['-R', '/a/b.mp4'] });
  expect(folderCommand('linux', '/a/b.mp4')).toEqual({ program: 'xdg-open', args: ['/a'] });
});

it('is called as this computer calls it', () =>
  expect(['Win32', 'MacIntel', 'Linux x86_64', ''].map(browserName)).toEqual(['Explorer', 'Finder', 'folder', 'folder']));

it('shows a picture of the film', async () => {
  expect(await press(PICTURE)).toBe(200);
  expect(shown).toEqual([realpathSync(join(f.root, PICTURE))]);
});

it('shows nothing else, and nothing to a visitor from elsewhere, even with the password', async () => {
  shown.length = 0;
  for (const file of ['../secret.png', 'C:\\Windows\\notepad.exe', 'studio/vision/notes.md', undefined, 7]) expect(await press(file)).toBe(400);
  expect(await press(PICTURE, { host: 'film.example.com' })).toBe(400);
  expect(await press(PICTURE, { 'x-forwarded-for': '192.0.2.7' })).toBe(400);
  expect(shown).toEqual([]);
});

it('one who names this machine from another one is not at home', () => {
  const host = '127.0.0.1:8791';
  expect(fromHere({ host }, 8791, '127.0.0.1')).toBe(true);
  expect(fromHere({ host }, 8791, '::ffff:127.0.0.1')).toBe(true);
  expect(fromHere({ host }, 8791, '192.0.2.7')).toBe(false);
  expect(fromHere({ host }, 8791, undefined)).toBe(false);
});
