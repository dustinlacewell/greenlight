/** The login before the site: who comes through it, and that every doubt refuses. The team and its keys are made up here. */
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { certsOfCloudflare, refusal, type Keys } from '../server/http/access.ts';
import { context, serve } from '../server/http/app.ts';
import { admit, doorOf, fromHere, type Door } from '../server/http/guard.ts';
import { outsideOf } from '../server/http/outside.ts';
import { fixture } from './fixture.ts';

const [team, other] = [1, 2].map(() => generateKeyPairSync('rsa', { modulusLength: 2048 }));
const jwk = (kid: string, key: KeyObject) => ({ ...key.export({ format: 'jwk' }), kid });
const HOST = 'site.example.com';
const keys: Keys = async () => [jwk('one', team.publicKey)];

const coded = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const later = () => Math.floor(Date.now() / 1000) + 600;
const claims = { iss: 'https://crew.cloudflareaccess.com', aud: ['this-site'] };
function token(more: object = {}, { key = team.privateKey, head = {} }: { key?: KeyObject; head?: object } = {}): string {
  const said = `${coded({ alg: 'RS256', kid: 'one', ...head })}.${coded({ ...claims, exp: later(), ...more })}`;
  return `${said}.${sign('RSA-SHA256', Buffer.from(said), key).toString('base64url')}`;
}

const f = fixture();
const door: Door = { port: 0, outside: { host: HOST, team: 'crew', aud: 'this-site', keys } };
const dist = join(f.root, 'page');
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, 'index.html'), '<title>site</title>');
const opened: string[] = [];
const server = serve(context(f.root, async (full) => { opened.push(full); }), door, dist);
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });

type Headers = Record<string, string | string[]>;
function ask(path: string, headers: Headers, post?: object): Promise<number> {
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: door.port, path, method: post ? 'POST' : 'GET', headers }, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode!));
    });
    req.on('error', fail);
    req.end(post && JSON.stringify(post));
  });
}
const local = (): Headers => ({ host: `127.0.0.1:${door.port}` });
/** As the tunnel hands it on. */
const away = (said?: string): Headers => ({ host: HOST, 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '1.2.3.4', ...(said === undefined ? {} : { 'cf-access-jwt-assertion': said }) });
const state = (headers: Headers) => ask('/api/state', headers);

describe('from outside', () => {
  it('a good token opens the page and what it asks for', async () => {
    expect([await ask('/', away(token())), await state(away(token())), await state(away(token({ aud: 'this-site' })))]).toEqual([200, 200, 200]);
  });
  it.each<[string, () => string | undefined]>([
    ['no token', () => undefined],
    ['an empty one', () => ''],
    ['no token at all in its shape', () => 'one.two.three'],
    ['a wrong signature', () => token({}, { key: other.privateKey })],
    ['a signature cut off', () => token().split('.').slice(0, 2).join('.').concat('.')],
    ['words changed after it was signed', () => { const [h, , s] = token().split('.'); return [h, coded({ ...claims, exp: later() + 9 }), s].join('.'); }],
    ['no signature asked for', () => `${coded({ alg: 'none', kid: 'one' })}.${coded({ ...claims, exp: later() })}.x`],
    ['another key of nobody', () => token({}, { head: { kid: 'two' } })],
    ['no name of a key', () => token({}, { head: { kid: undefined } })],
    ['expired', () => token({ exp: later() - 1200 })],
    ['without an end', () => token({ exp: undefined })],
    ['not yet good', () => token({ nbf: later() })],
    ['another audience', () => token({ aud: ['another'] })],
    ['no audience', () => token({ aud: undefined })],
    ['another team', () => token({ iss: 'https://others.cloudflareaccess.com' })],
  ])('refused: %s', async (_, said) => expect(await state(away(said()))).toBe(403));
  it('two tokens are none', async () => expect(await state({ ...away(), 'cf-access-jwt-assertion': [token(), token()] })).toBe(403));
  it('keys that do not come open nothing', async () => {
    const good = door.outside!;
    door.outside = { ...good, keys: () => Promise.reject(new Error('no line')) };
    expect(await state(away(token()))).toBe(403);
    door.outside = good;
  });
  it('another name of the site, with a good token', async () => expect(await state({ ...away(token()), host: 'other.example.com' })).toBe(403));
  it('a picture is asked for a token as the page is', async () => {
    const picture = '/api/file?p=studio/output/opening/quay-gate/door.png';
    expect([await ask(picture, away()), await ask(picture, away(token()))]).toEqual([403, 200]);
  });
});

describe('who says they are here', () => {
  it('this machine needs no token', async () => expect([await state(local()), await state({ host: `localhost:${door.port}` })]).toEqual([200, 200]));
  it.each(['cf-connecting-ip', 'cf-ray', 'cdn-loop', 'x-forwarded-for', 'x-forwarded-host', 'x-real-ip', 'forwarded', 'via'])('a local name with %s came through a proxy', async (name) => {
    const pretends = { ...local(), [name]: '127.0.0.1' };
    expect([await state(pretends), await state({ ...pretends, 'cf-access-jwt-assertion': token() })]).toEqual([403, 200]);
  });
  it('the talk with the director opens with the login, and only with it', async () => {
    const talk = '/api/director/earlier';
    expect([await ask(talk, away(token())), await ask(talk, away()), await ask(talk, away(token({ aud: 'another' })))]).toEqual([200, 403, 403]);
    // The login alone sends nothing: the page itself must be from this start of the site.
    expect(await ask('/api/director/stop', { ...away(token()), 'content-type': 'application/json', origin: `https://${HOST}` }, {})).toBe(403);
  });
  it('a folder opens only for one who sits here', async () => {
    const file = { file: 'studio/output/opening/quay-gate/door.png' };
    const json = { 'content-type': 'application/json' };
    expect(await ask('/api/folder', { ...away(token()), ...json, origin: `https://${HOST}` }, file)).toBe(400);
    expect(opened).toEqual([]);
    expect(await ask('/api/folder', { ...local(), ...json, origin: `http://127.0.0.1:${door.port}` }, file)).toBe(200);
    expect(opened).toHaveLength(1);
  });
});

/** What a tunnel hands on that hides where the request came from: the name the site has outside, and no word of a proxy. */
const hidden = (said?: string): Headers => ({ host: HOST, ...(said === undefined ? {} : { 'cf-access-jwt-assertion': said }) });
const ADDRESSES = ['/', '/judge', '/assets/x.js', '/api/state', '/api/words', '/api/events', '/api/studio/plan', '/api/file?p=studio/output/opening/quay-gate/door.png',
  '/api/director', '/api/director/events', '/api/director/say', '/api/director/x/y', '/api/no-such-door'];

describe('a tunnel that hides itself', () => {
  it.each(ADDRESSES)('%s is refused without a token', async (path) => {
    expect([await ask(path, hidden()), await ask(path, hidden('')), await ask(path, hidden(token({}, { key: other.privateKey })))]).toEqual([403, 403, 403]);
  });
  it('and opens with one', async () => expect([await ask('/', hidden(token())), await state(hidden(token()))]).toEqual([200, 200]));
  it.each(ADDRESSES)('%s with a local name and the public one beside it is refused', async (path) => {
    const forgeries: Headers[] = [{ 'x-forwarded-host': HOST }, { forwarded: `host=${HOST}` }, { 'x-original-host': HOST }, { cookie: 'a=b; CF_Authorization=x' }, { origin: `https://${HOST}` }];
    for (const forged of forgeries) {
      expect(await ask(path, { ...local(), ...forged })).toBe(403);
    }
  });
  it.each(['/api/director/say', '/api/director/stop', '/api/note'])('nothing is sent to %s without a token', async (path) => {
    const json = { 'content-type': 'application/json', origin: `https://${HOST}` };
    expect([await ask(path, { ...hidden(), ...json }, {}), await ask(path, { ...local(), 'x-forwarded-for': '1.2.3.4', ...json }, {})]).toEqual([403, 403]);
  });
  it('a line of news and a web socket are refused as a page is', async () => {
    const socket = { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' };
    for (const path of ['/', '/api/events', '/api/director/events']) {
      expect([await ask(path, { ...hidden(), ...socket }), await ask(path, { ...hidden(), accept: 'text/event-stream' })]).toEqual([403, 403]);
    }
  });
  it('is never at home, with a token or without', () => {
    const port = door.port;
    expect([hidden(), hidden(token()), { host: `${HOST}:${port}` }].map((h) => fromHere(h, port, '127.0.0.1'))).toEqual([false, false, false]);
  });
  it('a local name from another machine is refused, also with a token', async () => {
    const from = async (h: Headers, address?: string) => (await admit('GET', h, door, address)).ok;
    expect([await from(local(), '127.0.0.1'), await from(local(), '::1'), await from(local(), '192.168.1.7'), await from(local(), undefined),
      await from({ ...local(), 'cf-access-jwt-assertion': token() }, '192.168.1.7')]).toEqual([true, true, false, false, true]);
  });
});

describe('a change from outside', () => {
  const note = { id: 'film', words: 'from the phone' };
  const notes = () => readFileSync(join(f.root, 'studio/vision/notes.md'), 'utf8');
  const say = (headers: Headers) => ask('/api/note', { 'content-type': 'application/json', ...headers }, note);
  it('needs the token and the site\'s own Origin', async () => {
    const before = notes();
    expect([
      await say({ ...away(), origin: `https://${HOST}` }), await say(away(token())), await say({ ...away(token()), origin: 'https://evil.example' }),
      await say({ ...away(token()), origin: `http://${HOST}` }), await say({ ...away(token()), origin: `http://127.0.0.1:${door.port}` }),
    ]).toEqual([403, 403, 403, 403, 403]);
    expect(notes()).toBe(before);
    expect(await say({ ...away(token()), origin: `https://${HOST}` })).toBe(200);
    expect(notes()).toContain('from the phone');
  });
});

describe('the settings of the login', () => {
  const env = { GREENLIGHT_OUTSIDE_HOST: 'Site.Example.com', GREENLIGHT_OUTSIDE_TEAM: 'crew', GREENLIGHT_OUTSIDE_AUD: 'this-site' };
  const told = (e: Record<string, string>) => { const o = outsideOf(e); return o && [o.host, o.team, o.aud]; };
  it('none: the site is for this machine', () => expect([outsideOf({}), doorOf({}, 1).outside]).toEqual([undefined, undefined]));
  it('from the environment', () => expect(told(env)).toEqual([HOST, 'crew', 'this-site']));
  it('from a file, and the environment before it', () => {
    const file = join(f.root, 'outside.json');
    writeFileSync(file, JSON.stringify({ host: HOST, team: 'crew', aud: 'this-site' }));
    expect(told({ GREENLIGHT_OUTSIDE: file })).toEqual([HOST, 'crew', 'this-site']);
    expect(told({ GREENLIGHT_OUTSIDE: file, GREENLIGHT_OUTSIDE_AUD: 'that-one' })).toEqual([HOST, 'crew', 'that-one']);
  });
  it.each(Object.keys(env))('it does not start without %s', (name) => expect(() => outsideOf({ ...env, [name]: undefined })).toThrow(name));
  it.each([['HOST', 'localhost'], ['HOST', '127.0.0.1'], ['HOST', 'https://site.example.com/x'], ['TEAM', 'evil.example/#']])('nor with %s=%s', (name, value) => {
    expect(() => outsideOf({ ...env, [`GREENLIGHT_OUTSIDE_${name}`]: value })).toThrow(name);
  });
  it('nor with a file that is not there', () => expect(() => outsideOf({ GREENLIGHT_OUTSIDE: join(f.root, 'none.json') })).toThrow('could not be read'));
  it('nor with a password beside it', () => expect(() => doorOf({ ...env, GREENLIGHT_PASSWORD: 'a long enough one' }, 1)).toThrow('not with both'));
  it('nor open to the whole network', () => expect(() => doorOf({ ...env, GREENLIGHT_HOST: '0.0.0.0' }, 1)).toThrow('GREENLIGHT_PASSWORD'));
});

describe('the keys of a team', () => {
  it('are asked for once, however many come at once, and again after a failure', async () => {
    const answers = [new Response('', { status: 500 }), Response.json({ keys: [jwk('one', team.publicKey)] })];
    const fetcher = vi.fn(async () => answers.shift()!);
    const own = { team: 'crew', aud: 'this-site', keys: certsOfCloudflare(fetcher as unknown as typeof fetch) };
    expect(await refusal(token(), own)).toBe('the token could not be checked');
    expect(await Promise.all([1, 2, 3].map(() => refusal(token(), own)))).toEqual([undefined, undefined, undefined]);
    expect(fetcher.mock.calls.map((c) => (c as unknown[])[0])).toEqual(Array(2).fill('https://crew.cloudflareaccess.com/cdn-cgi/access/certs'));
  });
});
