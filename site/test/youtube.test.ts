/** From outside a film is watched on YouTube, at home it is the file; and without a list nothing of this is there. */
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { assemble } from '../server/model/assemble.ts';
import { production, readSettings } from '../server/production.ts';
import { readYoutube, youtubeUrl } from '../server/read/youtube.ts';
import { reelOf } from '../src/film/reel.ts';
import { NO_FILM } from '../src/no-film.ts';
import { playsHere, showing } from '../src/shot/showing.ts';
import { fixture } from './fixture.ts';

const CLIP = 'studio/output/opening/quay-gate/door.mp4';
const STILL = 'studio/output/opening/quay-gate/door.png';
const LIST = 'studio/record/youtube.json';
const ID = 'AbCdEfGhIjK';
const URL_ = `https://youtu.be/${ID}`;
const list = (more: object = {}) => JSON.stringify({ [CLIP]: { id: ID, url: URL_, size: 10, view: 'unlisted', uploaded: '2026-12-26 16:59', ...more } });
const g = fixture();
afterAll(() => g.remove());
afterEach(() => { production.extras = {}; });

describe('the list of films on YouTube', () => {
  it('is named in the settings, inside the production', () => {
    const of = (youtube: unknown) => readSettings(JSON.stringify({ site: { youtube } }), '/x').production.extras.youtube;
    expect([of(LIST), of('./a\\b.json'), of('')]).toEqual([LIST, 'a/b.json', undefined]);
    for (const wrong of [7, '../a.json', 'C:/a.json']) expect(() => of(wrong)).toThrow('site.youtube');
  });
  it.each(['https://youtu.be/a', 'https://youtube.com/watch?v=a', 'https://www.youtube.com/watch?v=a'])('takes %s', (u) => expect(youtubeUrl(u)).toBe(u));
  it.each(['http://youtu.be/a', 'javascript:alert(1)', 'https://youtu.be.evil.example/a', 'https://m.youtube.com/a', 'https://a@youtu.be/a',
    'https://youtu.be:8443/a', 'youtu.be/a', '', 7])('refuses %s', (u) => expect(youtubeUrl(u)).toBeUndefined());
  it('missing or half written: no film is on YouTube', () => {
    expect(readYoutube('')).toEqual({ items: [], bad: [] });
    expect(readYoutube('{ "a.mp4": { "url": "https://you').items).toEqual([]);
    expect(readYoutube('[1]').items).toEqual([]);
  });
  it('an id of another shape does not count', () => {
    for (const id of ['short', `${ID}/../x`, `${ID}?a=`, 12, undefined]) expect(readYoutube(list({ id })).items[0].id).toBeUndefined();
    expect(readYoutube(list()).items[0].id).toBe(ID);
  });
});

describe('what the page is told', () => {
  it('nothing, where no list is named', () => {
    g.put(LIST, list());
    expect('youtube' in JSON.parse(JSON.stringify(assemble(g.root)))).toBe(false);
  });
  it('only a film whose size is the listed one', () => {
    production.extras = { youtube: LIST };
    const told = (text: string) => { g.put(LIST, text); return assemble(g.root).youtube; };
    expect(told(list())).toEqual({ [CLIP]: { url: URL_, id: ID, view: 'unlisted' } });
    expect(told(list({ size: 11 }))).toEqual({});
    expect(told(list({ url: 'https://evil.example/x' }))).toEqual({});
  });
});

describe('how a film is shown', () => {
  const upload = { url: URL_, id: ID, view: 'unlisted' };
  it('at home, the file', () => {
    expect(showing('video', false, upload)).toEqual({ how: 'file' });
    expect(showing('video', false)).toEqual({ how: 'file' });
  });
  it('unlisted: the player in the page', () => expect(showing('video', true, upload)).toEqual({ how: 'player', id: ID, url: URL_ }));
  it.each(['private', 'public', undefined])('view %s: a button', (view) => expect(showing('video', true, { ...upload, view })).toEqual({ how: 'link', url: URL_ }));
  it('unlisted without a good id: a button', () => expect(showing('video', true, { url: URL_, view: 'unlisted' })).toEqual({ how: 'link', url: URL_ }));
  it('not in the list: absent, never the file', () => expect(showing('video', true)).toEqual({ how: 'absent' }));
  it('stills and sounds as before', () => expect([showing('audio', true), showing('image', true)]).toEqual([{ how: 'file' }, { how: 'file' }]));
  it('the film so far leaves out what cannot play, and says so', () => {
    const scenes = assemble(g.root).sections.flatMap((s) => s.scenes);
    expect(reelOf(NO_FILM, scenes)).toMatchObject({ clips: [{ media: { path: CLIP } }], held: false });
    expect(reelOf(NO_FILM, scenes, (m) => playsHere(showing(m.kind, true)))).toEqual({ clips: [], held: true });
    const shot = scenes.flatMap((c) => c.shots).find((x) => x.media.some((m) => m.path === CLIP))!;
    const cut = { version: 2 as const, stamp: 'x', stands: {}, scenes: [{ id: 's', name: 'One', clips: [{ id: 'c', shot: shot.id }] }] };
    expect(reelOf({ cut }, scenes, () => false)).toEqual({ clips: [], held: true });
  });
});

describe('the server', () => {
  const HOST = 'films.example.com';
  // Who may enter is another test's matter: here a password lets a visitor in.
  const door: Door = { port: 0, password: 'open' };
  const server = serve(context(g.root), door, join(g.root, 'dist'));
  beforeAll(async () => {
    g.put('studio/vision/sound.wav', 'RIFF0000');
    g.put('dist/index.html', '<!doctype html><title>x</title>');
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
  });
  afterAll(() => { server.close(); server.closeAllConnections(); });
  const outside = { host: HOST, 'x-forwarded-for': '203.0.113.7', authorization: `Basic ${Buffer.from('me:open').toString('base64')}` };
  const local = () => ({ ...outside, host: `127.0.0.1:${door.port}`, 'x-forwarded-for': undefined });
  const get = (path: string, headers: Record<string, string | undefined>, method = 'GET') => new Promise<{ status: number; body: string; policy: string }>((done, fail) => {
    const sent = Object.fromEntries(Object.entries({ range: 'bytes=2-4', ...headers }).filter((h): h is [string, string] => h[1] !== undefined));
    request({ host: '127.0.0.1', port: door.port, path, method, headers: sent }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => done({ status: res.statusCode!, body, policy: String(res.headers['content-security-policy']) }));
    }).on('error', fail).end();
  });
  const file = (path: string) => `/api/file?p=${path}`;

  it('with a list, sends no film outside, but stills and sounds', async () => {
    production.extras = { youtube: LIST };
    for (const method of ['GET', 'HEAD']) expect((await get(file(CLIP), outside, method)).status).toBe(403);
    expect((await get(file(CLIP), local())).body).toBe('234');
    expect((await get(file(STILL), outside)).status).toBe(206);
    expect((await get(file('studio/vision/sound.wav'), outside)).status).toBe(206);
  });
  it('without one, sends the film to everybody who may enter', async () => expect((await get(file(CLIP), outside)).body).toBe('234'));
  it('tells only a page outside that it is away, and lets only that one load the player', async () => {
    const page = async (headers: Record<string, string | undefined>) => {
      const { body, policy } = await get('/', headers);
      return [/&quot;away&quot;:true/.test(body), policy.includes('youtube')];
    };
    production.extras = { youtube: LIST };
    expect([await page(outside), await page(local())]).toEqual([[true, true], [false, false]]);
    production.extras = {};
    expect(await page(outside)).toEqual([false, false]);
  });
});
