/** The doors for a bridge to a director from outside: what they answer, and that only a program on this machine passes. */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { spokenIn } from '../../core/formats/outside.ts';
import { mailbox } from '../server/write/outside.ts';
import { outsideRunner, emptyMailbox } from '../server/director/outside.ts';
import type { Session } from '../server/director/runner.ts';
import { context, serve } from '../server/http/app.ts';
import { mayNotPass } from '../server/http/bridge.ts';
import type { Door } from '../server/http/guard.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
const elsewhere = mkdtempSync(join(tmpdir(), 'greenlight-elsewhere-'));
const door: Door = { port: 0, outside: { host: 'site.example.com', team: 'crew', aud: 'this-site', keys: async () => [] } };
const server = serve(context(f.root), door);
const own = (name: string) => join(f.root, 'cache/greenlight/director', name);
const PICTURE = 'studio/output/opening/quay-gate/door.png';
let session: Session;
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); rmSync(elsewhere, { recursive: true, force: true }); });
const choose = (more: object) => f.put('cache/greenlight/director/account.json', JSON.stringify({ id: 'a-1', ...more }));
const runs = async () => { session?.end(); session = await outsideRunner({ look: 10 })({ folder: f.root, instructions: 'You direct.', model: '', neverAsks: true } as never, () => {}); };
beforeEach(async () => { rmSync(own('outside'), { recursive: true, force: true }); choose({ outside: { name: 'Ada' } }); await runs(); return () => session.end(); });

interface Answer { status: number; body: any }
function ask(path: string, { post, headers = {}, method = post ? 'POST' : 'GET' }: { post?: unknown; headers?: Record<string, string | undefined>; method?: string } = {}): Promise<Answer> {
  const all = { host: `127.0.0.1:${door.port}`, ...(post ? { 'content-type': 'application/json' } : {}), ...headers };
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: door.port, path: `/api/outside/${path}`, method, headers: Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as Record<string, string> }, (res) => {
      let text = '';
      res.on('data', (d) => { text += d; });
      res.on('end', () => done({ status: res.statusCode!, body: text ? JSON.parse(text) : undefined }));
    });
    req.on('error', fail);
    req.end(post === undefined ? undefined : JSON.stringify(post));
  });
}
const post = (more: object) => ask('messages', { post: { text: '', files: [], ...more } });
const said = () => spokenIn(existsSync(own('outside/said.jsonl')) ? readFileSync(own('outside/said.jsonl'), 'utf8') : '').map((one) => one.words);

describe('what waits', () => {
  it('has numbers that never fall, and reading says no more than that it is awake', async () => {
    expect((await ask('latest')).body).toEqual({ latest: 0 });
    session.send('Show me the door', { by: 'patron', on: { thing: 'opening/quay-gate', file: PICTURE, second: 2.5 }, pictures: ['studio/a.png'] });
    session.send('The hour.');
    await ask('latest');
    // Anybody can cause that one.
    expect(existsSync(own('outside/asked.json'))).toBe(false);
    const before = mailbox(f.root).sign();
    // The words of the patron wait; the hour is no reason to be called out of one's work.
    expect((await ask('latest')).body).toEqual({ latest: 2, waits: { count: 1, since: expect.stringMatching(/Z$/), after: 0 } });
    expect((await ask('notes?after=0&limit=1')).body).toEqual({ more: true, notes: [{
      id: 1, at: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/), by: 'the patron', text: 'Show me the door', about: 'opening/quay-gate', file: join(f.root, PICTURE), second: 2.5, attachments: [join(f.root, 'studio/a.png')],
    }] });
    expect((await ask('notes?after=1')).body).toMatchObject({ more: false, notes: [{ id: 2, by: 'the site', text: 'The hour.' }] });
    expect(mailbox(f.root).sign()).toEqual(before);
    expect(existsSync(own('outside/asked.json'))).toBe(true);
    await post({ text: 'One of my own' });
    expect((await ask('latest')).body).toMatchObject({ latest: 2, waits: { count: 1 } });
    await runs();
    await post({ text: 'Here it is', reply_to: 1 });
    expect((await ask('latest')).body).toEqual({ latest: 2 });
    // Another one takes over: its mail begins behind the numbers of the one before.
    session.end();
    emptyMailbox(f.root);
    expect([(await ask('latest')).body, (await ask('notes')).body]).toEqual([{ latest: 2 }, { notes: [], more: false }]);
    await runs();
    session.send('For you');
    expect((await ask('notes?after=2')).body.notes).toMatchObject([{ id: 3, text: 'For you' }]);
  });
  it('is told also while another directs, and a message is refused then', async () => {
    session.send('One');
    choose({});
    expect([(await ask('latest')).body.latest, (await ask('notes')).body.notes.length]).toEqual([1, 1]);
    expect(existsSync(own('outside/asked.json'))).toBe(false);
    expect(await post({ text: 'Hello' })).toEqual({ status: 400, body: { error: expect.stringMatching(/^Nothing was sent: Claude Code directs now/) } });
    expect(said()).toEqual([]);
  });
  it('a question that is none is refused', async () => expect([(await ask('notes?after=x')).status, (await ask('else')).status]).toEqual([400, 404]));
});

describe('a message', () => {
  it('that answers a number says that all up to there was read', async () => {
    session.send('One');
    session.send('Two');
    expect((await post({ text: 'Yes.', reply_to: 1 })).body).toEqual({ id: expect.stringMatching(/^o-/) });
    expect(mailbox(f.root).sign()).toMatchObject({ out: 1, got: 1, idle: true });
    await post({ text: 'And no.' });
    expect(mailbox(f.root).sign()).toMatchObject({ got: 1 });
    await post({ text: 'Done.', reply_to: 2 });
    expect(mailbox(f.root).sign()).toMatchObject({ out: 2, got: 2, idle: true });
    expect((await post({ text: 'What?', reply_to: 9 })).body.error).toBe('Nothing was sent: there is no note 9');
    expect(said()).toEqual(['Yes.', 'And no.', 'Done.']);
  });
  it('shows each file once: where the words name it, else below them', async () => {
    const film = join(f.root, 'studio/output/opening/quay-gate/door.mp4');
    await post({ text: `Look: ![the door](${PICTURE})`, files: [join(f.root, PICTURE), film] });
    await post({ text: `At ![](${film.replaceAll('\\', '/')}#t=2.5)`, files: [film] });
    await post({ files: [join(f.root, 'studio/vision/notes.md')] });
    expect(said()).toEqual([`Look: ![the door](${PICTURE})\n![door](studio/output/opening/quay-gate/door.mp4)`, 'At ![](studio/output/opening/quay-gate/door.mp4#t=2.5)', '`studio/vision/notes.md`']);
  });
  it('brings a picture in from elsewhere, and nothing else from there', async () => {
    const picture = join(elsewhere, 'my (new) one.png');
    writeFileSync(picture, PNG);
    writeFileSync(join(elsewhere, 'keys.txt'), 'x');
    await post({ text: 'New', files: [picture] });
    const [, path] = /^New\n!\[my \(new\) one\]\((studio\/\S+\.png)\)$/.exec(said()[0])!;
    expect(readFileSync(join(f.root, path))).toEqual(PNG);
    expect((await post({ files: [join(elsewhere, 'keys.txt')] })).body.error).toContain('only pictures, films and sounds');
    expect((await post({ text: 'x', files: ['studio/none.png'] })).body.error).toBe('Nothing was sent: there is no file studio/none.png');
    expect((await post({ text: '![x](studio/none.png)' })).body.error).toBe('Nothing was sent: there is no file studio/none.png');
    expect(said()).toHaveLength(1);
  });
  it('of nothing is refused', async () => {
    for (const wrong of [{}, { text: 7 }, { text: 'a', files: 'b' }, { text: 'a', reply_to: 1.5 }]) expect((await post(wrong)).status).toBe(400);
    expect(said()).toEqual([]);
  });
});

describe('who passes', () => {
  it.each<[string, Record<string, string | undefined>]>([
    ['cf-connecting-ip', { 'cf-connecting-ip': '1.2.3.4' }], ['x-forwarded-for', { 'x-forwarded-for': '1.2.3.4' }],
    ['an Origin, also our own', { origin: 'http://127.0.0.1' }], ['a browser', { 'sec-fetch-site': 'none' }],
    ['the name the site has outside', { host: 'site.example.com' }], ['a name that points here', { host: 'evil.example.com' }], ['no port', { host: '127.0.0.1' }],
  ])('refused: %s', async (_, headers) => {
    for (const path of ['latest', 'notes?after=0']) expect(await ask(path, { headers })).toMatchObject({ status: 403, body: { error: expect.stringMatching(/^refused/) } });
    expect((await ask('messages', { headers, post: { text: 'Hello' } })).status).toBe(403);
    expect(said()).toEqual([]);
  });
  it('refused: a line from another machine, and a site with a password', () => {
    const from = (remoteAddress?: string) => ({ method: 'GET', headers: { host: `localhost:${door.port}` }, socket: { remoteAddress } }) as never;
    expect([mayNotPass(from('127.0.0.1'), door), mayNotPass(from('::1'), door)]).toEqual([undefined, undefined]);
    for (const address of ['192.168.0.9', undefined]) expect(mayNotPass(from(address), door)).toContain('this computer');
    expect(mayNotPass(from('127.0.0.1'), { port: door.port, password: 'a long password' })).toContain('password');
  });
  it('refused: a message that is not sent as JSON, and another method', async () => {
    for (const type of ['text/plain', undefined]) expect((await ask('messages', { post: { text: 'Hello' }, headers: { 'content-type': type } })).status).toBe(403);
    expect([(await ask('latest', { method: 'DELETE' })).status, (await ask('messages')).status]).toEqual([403, 404]);
  });
});
