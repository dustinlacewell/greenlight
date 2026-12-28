import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import { pictureCache } from '../server/http/cache.ts';
import { assemble } from '../server/model/assemble.ts';
import { join as join_, split } from '../shared/split.ts';
import { doorOf, type Door } from '../server/http/guard.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
const door: Door = { port: 0 };
const PASSWORD = 'a long enough one';
// A built page of its own, so that the test needs no build.
const dist = join(f.root, 'page');
mkdirSync(join(dist, 'assets'), { recursive: true });
writeFileSync(join(dist, 'index.html'), '<title>site</title>');
writeFileSync(join(dist, 'assets', 'index-AbC123.js'), `export const words = "${'stone '.repeat(600)}";`);
const server = serve(context(f.root), door, dist);
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });

interface Answer { status: number; headers: Record<string, any>; body: string }
function ask(path: string, headers: Record<string, string> = {}, post?: unknown): Promise<Answer> {
  const local = `127.0.0.1:${door.port}`;
  return new Promise((done, fail) => {
    const data = post === undefined ? undefined : JSON.stringify(post);
    const req = request({ host: '127.0.0.1', port: door.port, path, method: data ? 'POST' : 'GET',
      headers: { host: local, ...(data ? { 'content-type': 'application/json', origin: `http://${local}` } : {}), ...headers } }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => done({ status: res.statusCode!, headers: res.headers, body }));
    });
    req.on('error', fail);
    req.end(data);
  });
}
const text = (rel: string) => readFileSync(join(f.root, rel), 'utf8');

/** A request from another machine, with this password. */
const out = (password?: string) => ({ host: 'site.example.com', ...(password === undefined ? {} : { authorization: `Basic ${Buffer.from(`me:${password}`).toString('base64')}` }) });

describe('where the server listens', () => {
  it('is this machine alone, unless there is a password', () => {
    expect(doorOf({}, 1)).toEqual({ port: 1, host: '127.0.0.1' });
    expect(() => doorOf({ GREENLIGHT_HOST: '0.0.0.0' }, 1)).toThrow('GREENLIGHT_PASSWORD');
    expect(doorOf({ GREENLIGHT_HOST: '0.0.0.0', GREENLIGHT_PASSWORD: PASSWORD }, 1)).toEqual({ port: 1, host: '0.0.0.0', password: PASSWORD });
  });
  it('a short password is refused', () => expect(() => doorOf({ GREENLIGHT_PASSWORD: 'short' }, 1)).toThrow('too short'));
});

describe('without a password', () => {
  const status = async (headers: Record<string, string>) => (await ask('/api/state', headers)).status;
  it('nobody from outside gets in, whatever they say', async () => {
    expect([await status({}), await status(out()), await status(out(PASSWORD)), await status({ 'x-forwarded-for': '1.2.3.4' })]).toEqual([200, 403, 403, 403]);
  });
});

describe('with a password', () => {
  beforeAll(() => { door.password = PASSWORD; });
  afterAll(() => { delete door.password; });
  const status = async (headers: Record<string, string>) => (await ask('/api/state', headers)).status;
  it('it opens to who has it, and to nobody else, not even from here', async () => {
    expect([await status(out(PASSWORD)), await status(out()), await status(out('another one')), await status(out('')), await status({}), await status({ ...out(), authorization: 'Bearer x' })])
      .toEqual([200, 401, 401, 401, 401, 401]);
  });
  it('the browser is told to ask for it', async () => expect((await ask('/', out())).headers['www-authenticate']).toMatch(/^Basic /));
  it('a change needs the Origin of the site itself', async () => {
    const headers = { ...out(PASSWORD), 'content-type': 'application/json' };
    expect((await ask('/api/note', { ...headers, origin: 'https://evil.example' }, { id: 'film', words: 'x' })).status).toBe(403);
    expect((await ask('/api/note', { ...headers, origin: 'https://site.example.com' }, { id: 'film', words: 'from the phone' })).status).toBe(200);
  });
  it('nothing is written without it', async () => {
    const before = text('studio/vision/notes.md');
    expect((await ask('/api/note', { ...out(), 'content-type': 'application/json', origin: 'https://site.example.com' }, { id: 'film', words: 'x' })).status).toBe(401);
    expect(text('studio/vision/notes.md')).toBe(before);
  });
});

describe('it does no harm', () => {
  it('refuses a foreign Host and a foreign Origin', async () => {
    expect((await ask('/api/state', { host: 'evil.example' })).status).toBe(403);
    expect((await ask('/api/state', { origin: 'http://evil.example' })).status).toBe(403);
    expect((await ask('/api/note', { origin: 'http://evil.example' }, { id: 'film', words: 'x' })).status).toBe(403);
  });
  it.each(['../x.png', '..%2F..%2Fx.png', 'C:/Windows/x.png', '//server/share/x.png', 'studio/vision/timeline.json', ''])('refuses %s', async (p) => {
    expect((await ask(`/api/file?p=${p}`)).status).toBe(404);
  });
  it('answers a byte range, so that films seek', async () => {
    const a = await ask('/api/file?p=studio/output/opening/quay-gate/door.mp4', { range: 'bytes=2-4' });
    expect([a.status, a.body, a.headers['content-range']]).toEqual([206, '234', 'bytes 2-4/10']);
  });
});

describe('what it writes, whole, and reads back', () => {
  it('a new shot, its green light, and undo', async () => {
    const added = JSON.parse((await ask('/api/op', {}, { op: 'add', scene: 'opening', name: 'The third door', seconds: 20, line: 'A third.' })).body);
    expect(added.id).toBe('the-third-door');
    await ask('/api/op', {}, { op: 'green', id: added.id, value: 'yes' });
    const state = JSON.parse((await ask('/api/state')).body);
    const shot = state.sections[0].scenes[0].shots.find((s: any) => s.id === added.id);
    expect([shot.state, shot.green, shot.seconds]).toEqual(['planned', 'yes', 20]);
    await ask('/api/op', {}, added.inverse);
    const file = JSON.parse(text('studio/vision/timeline.json'));
    expect(file.sections[0].scenes[0].shots.find((s: any) => s.id === added.id).state).toBe('dropped');
    expect(file.sections[0].scenes[0].keep).toBe('a field the site does not know');
  });
  it('move, length, pick and Next up come back with their undo', async () => {
    const before = text('studio/vision/timeline.json');
    const undo = [];
    for (const op of [{ op: 'move', id: 'quay-gate', scene: 'opening', index: 1 }, { op: 'sceneLength', id: 'opening', seconds: 200 },
      { op: 'set', id: 'quay-gate', seconds: 80 }, { op: 'pick', id: 'quay-gate', path: 'a.png' }, { op: 'next', list: ['quay-gate', 'ghost'] }])
      undo.push(JSON.parse((await ask('/api/op', {}, op)).body).inverse);
    expect(JSON.parse(text('studio/vision/timeline.json')).next).toEqual(['quay-gate']);
    for (const op of undo.reverse()) await ask('/api/op', {}, op);
    expect(JSON.parse(text('studio/vision/timeline.json'))).toEqual({ ...JSON.parse(before), next: [] });
  });
  it('a note', async () => {
    await ask('/api/note', {}, { id: 'quay-gate', words: 'too\nclean', second: 3.25, x: 0.5, y: 0.5, file: 'a.mp4' });
    expect(text('studio/vision/notes.md')).toMatch(/- \[ \] \d{4}-\d\d-\d\d \d\d:\d\d \| quay-gate \| @3\.[23]s \(0\.500,0\.500\) too clean \[on `a\.mp4`\]\n$/);
  });
  it('a verdict, with words that look like an option', async () => {
    const file = 'studio/output/opening/quay-gate/door.mp4';
    const a = await ask('/api/verdict', {}, { file, kind: 'opening', grade: 'mixed', words: '--help "too" fast & $HOME', title: 'move', about: '' });
    expect(a.body).toBe('{}');
    expect(text('studio/verdicts/opening.md')).toContain(`"--help 'too' fast & $HOME"`);
    expect(text('studio/verdicts/opening.md')).toMatch(/\(\d{4}-\d\d-\d\d \d\d:\d\d; typed in the site\)/);
    const state = JSON.parse((await ask('/api/state')).body);
    expect(state.waiting.filter((w: any) => w.type === 'showing')).toEqual([]);
  });
  it('a verdict on a file that is not there is refused', async () => {
    const a = await ask('/api/verdict', {}, { file: 'a.png', kind: 'opening', grade: 'liked', words: ' ', title: '', about: '' });
    expect(a.status).toBe(400);
  });
});

describe('what the patron brings', () => {
  const data = `data:image/png;base64,${PNG.toString('base64')}`;
  const bring = (body: object, headers: Record<string, string> = {}) => ask('/api/reference', headers, body);
  const made = async (body: object) => JSON.parse((await bring(body)).body).path as string;
  const brought = () => (existsSync(join(f.root, 'intake')) ? readdirSync(join(f.root, 'intake'), { recursive: true }).length : 0);
  /** refused, and not one file more */
  const refused = async (body: object, why: RegExp) => {
    const before = brought();
    const a = await bring(body);
    expect([a.status, brought()]).toEqual([400, before]);
    expect(JSON.parse(a.body).error).toMatch(why);
  };

  it('a picture for a scene, with words, scene, day and who, read back at once', async () => {
    const path = await made({ to: 'opening', line: 'The edge2 of this door', data });
    expect(path).toBe('intake/opening/the-edge2-of-this-door.png');
    const page = text('intake/opening/the-edge2-of-this-door.md');
    expect(page).toMatch(/- words: The edge2 of this door\n- for: The opening \(opening\)\n- day: \d{4}-\d\d-\d\d \d\d:\d\d\n- from: the patron\n/);
    const state = JSON.parse((await ask('/api/state')).body);
    expect(state.references[0]).toMatchObject({ thing: 'opening', line: 'The edge2 of this door', picture: path });
    expect((await ask(`/api/file?p=${path}`)).status).toBe(200);
  });
  it('never writes over anything, whatever the ending of what is there', async () => {
    f.put('intake/film/same-words.jpg', 'held');
    expect(await made({ to: 'film', line: 'Same words', data })).toBe('intake/film/same-words-b.png');
    expect(await made({ to: 'film', line: 'Same words', data })).toBe('intake/film/same-words-c.png');
    expect(text('intake/film/same-words.jpg')).toBe('held');
  });
  it('a link is written down as a link', async () => {
    await made({ to: 'quay-gate', line: 'This pier', link: 'https://example.com/a pier?x=1' });
    expect(text('intake/quay-gate/this-pier.md')).toContain('- link: https://example.com/a%20pier?x=1\n');
    for (const link of ['javascript:alert(1)', 'file:///C:/x.png', 'a pier']) await refused({ to: 'film', line: 'x', link }, /web link/);
  });
  it('a wrong kind of file, by its first bytes and not its name', async () => {
    const as = (bytes: string) => ({ to: 'film', line: 'x', name: 'photo.jpg', data: `data:image/jpeg;base64,${Buffer.from(bytes, 'latin1').toString('base64')}` });
    await refused(as('hello'), /JPEG, PNG or WebP/);
    await refused(as('GIF89a......'), /JPEG, PNG or WebP/);
    await refused(as('<svg onload=alert(1)>'), /JPEG, PNG or WebP/);
    await refused(as('\0\0\0\x18ftypheic\0\0\0\0'), /screenshot/);
  });
  it('a picture over 25 MB', async () => {
    const big = Buffer.alloc(25_000_001);
    PNG.copy(big);
    await refused({ to: 'film', line: 'x', data: big.toString('base64') }, /over 25 MB/);
  });
  it('a path in the name leads nowhere', async () => {
    for (const to of ['..', '../x', 'opening/../..', 'C:\\x', 'nobody']) await refused({ to, line: 'x', data }, /no such scene or shot/);
    expect(await made({ to: 'film', line: '../../../evil\\..\\name', name: '../../x.png', data })).toBe('intake/film/evil-name.png');
  });
  it('a word that Windows keeps for itself still makes a file', async () => {
    expect(await made({ to: 'film', line: 'Nul', data })).toBe('intake/film/the-nul.png');
  });
  it('"Not this one" writes a line and removes no file, the undo takes it out, and a use is read', async () => {
    const path = await made({ to: 'film', line: 'Take me back', link: 'https://example.com/x' });
    const written = text(path);
    const files = brought();
    const row = async () => JSON.parse((await ask('/api/state')).body).references.find((r: any) => r.page === path);
    expect((await bring({ page: path, dropped: true })).status).toBe(200);
    expect(text(path)).toMatch(/- from: the patron\n- dropped: \d{4}-\d\d-\d\d \d\d:\d\d\n/);
    expect((await row()).dropped).toBe(true);
    expect((await bring({ page: path, dropped: false })).status).toBe(200);
    expect(text(path)).toBe(written);
    expect((await row()).dropped).toBeUndefined();
    expect(brought()).toBe(files);
    f.put(path, `${written}- used: the edge2 of the quay gate, 26 December\n- used: the light\n`);
    await bring({ page: path, dropped: false }); // any change from the page reads the folder anew
    expect((await row()).used).toEqual([{ words: 'the edge2 of the quay gate', day: '26 December' }, { words: 'the light' }]);
  });
  it('"Not this one" reaches only a page the patron brought', async () => {
    f.put('intake/film/a-makers.md', '---\nwhat: x\nfrom: a maker\n---\n');
    for (const page of ['intake/film/a-makers.md', 'intake/film/../../film/notes.md', 'studio/vision/notes.md', 'intake/film/none.md']) {
      await refused({ page, dropped: true }, /no such reference/);
    }
    expect(text('intake/film/a-makers.md')).not.toContain('dropped');
  });
  it('words that look like lines of the page stay in one line', async () => {
    await made({ to: 'film', line: 'one\n- link: https://evil.example', data });
    expect(JSON.parse((await ask('/api/state')).body).references.find((r: any) => r.line.startsWith('one')).link).toBeUndefined();
  });
});

describe('who may keep an answer', () => {
  const PICTURE = '/api/file?p=studio/output/opening/quay-gate/door.mp4';
  const get = (path: string, more: Record<string, string> = {}) => ask(path, more);

  it.each(['/', '/today', '/assets/index-AbC123.js', '/api/state', '/api/words', PICTURE, '/api/file?p=no.png'])(
    'no shared cache keeps %s', async (path) => expect((await get(path)).headers['cache-control']).toMatch(/^(private|no-store)/));
  it('a file with a hash in its name is kept for good, the page that names it never', async () => {
    expect((await get('/assets/index-AbC123.js')).headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect((await get('/')).headers['cache-control']).toBe('no-store');
  });
  it('a small picture is kept for good only under the file\'s own time', () => {
    expect(pictureCache('1500', 1500.2)).toMatch(/immutable/);
    expect(pictureCache('1400', 1500)).toBe('private, max-age=86400');
    expect(pictureCache(null, 1500)).toBe('private, max-age=86400');
  });
  it.each(['/api/state', '/api/words'])('%s is asked again every time, and costs nothing when nothing is new', async (path) => {
    const first = await get(path);
    expect(first.headers['cache-control']).toBe('private, no-cache');
    const again = await get(path, { 'if-none-match': first.headers.etag });
    expect([again.status, again.body, again.headers['cache-control']]).toEqual([304, '', 'private, no-cache']);
    // The guard stands before the cache.
    expect((await ask(path, { ...out(), 'if-none-match': first.headers.etag })).status).toBe(403);
    expect((await get(path, { 'if-none-match': 'W/"an-older-one"' })).status).toBe(200);
  });
  it('a note shows at once, under a new version', async () => {
    const before = await get('/api/words');
    const state = await get('/api/state');
    await ask('/api/note', {}, { id: 'film', words: 'a new word' });
    const after = await get('/api/state', { 'if-none-match': state.headers.etag });
    expect(after.status).toBe(200);
    expect(after.body).toContain('a new word');
    expect(before.status).toBe(200);
  });
  it('text is packed for who takes it', async () => {
    expect((await get('/assets/index-AbC123.js', { 'accept-encoding': 'gzip, br' })).headers['content-encoding']).toBe('br');
    expect((await get('/assets/index-AbC123.js', { 'accept-encoding': 'gzip' })).headers['content-encoding']).toBe('gzip');
    expect((await get('/assets/index-AbC123.js')).headers['content-encoding']).toBeUndefined();
  });
});

describe('the film in two parts', () => {
  it('is whole again when the words have come', () => {
    const state = assemble(f.root);
    const { first, words } = split(state);
    expect(join_(first, words)).toEqual(state);
    expect(first.entries.filter((e) => e.kind === 'maker' || e.kind === 'director').every((e) => e.body === '')).toBe(true);
  });
});
