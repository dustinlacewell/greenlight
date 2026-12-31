/** The talk with the director from end to end, with a session that only plays one: written first, handed on once, gone on with, refused. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_HEADER, type News, type Standing } from '../shared/director.ts';
import { director, type Director } from '../server/director/director.ts';
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import type { Heard, Order, Runner } from '../server/director/runner.ts';
import { context, serve } from '../server/http/app.ts';
import { directorDoor, newer } from '../server/http/director.ts';
import type { Door } from '../server/http/guard.ts';
import { production } from '../server/production.ts';
import { fixture } from './fixture.ts';

/** Plays the program: remembers what it was given, and says what the test lets it say. */
function player(fails?: () => Error | undefined) {
  const starts: { order: Order; sent: string[]; hear: (h: Heard) => void; stopped: number; letGo: number; ended: boolean }[] = [];
  const runner: Runner = async (order, hear) => {
    const wrong = fails?.();
    if (wrong) throw wrong;
    const one = { order, sent: [] as string[], hear, stopped: 0, letGo: 0, ended: false };
    starts.push(one);
    return { send: (w) => { one.sent.push(w); }, async stop() { one.stopped++; }, async stopOne() {}, async use() {}, async letGo() { one.letGo++; }, async size() { return undefined; }, compact() {}, end() { one.ended = true; } };
  };
  return { runner, starts, get last() { return starts[starts.length - 1]; } };
}
const id = (n: number) => `m-${String(n).padStart(12, '0')}`;
const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });

let f: ReturnType<typeof fixture>;
beforeEach(() => { f = fixture(); });
afterEach(() => f.remove());

function open(play: ReturnType<typeof player>) {
  const one: Director = director({ root: f.root, runner: play.runner, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => 'You direct.' });
  let standing!: Standing;
  standing = one.listen((news: News) => { if (news.standing) standing = news.standing; }).standing;
  return { one, now: () => standing, words: () => one.read().map((s) => `${s.who}: ${s.words}`) };
}

describe('the talk', () => {
  it('starts the director with the first words, which are written down before he has them', async () => {
    let written = '';
    const play = player();
    const slow: Runner = (order, hear) => { written = readFileSync(join(f.root, talkFile()), 'utf8'); return play.runner(order, hear); };
    const { one, now } = open({ ...play, runner: slow });
    expect(now().state).toBe('asleep');
    one.say('Hello', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    expect(written).toContain('Hello');
    expect(play.last.sent[0]).toMatch(/first talk[\s\S]*Hello$/);
    expect(now().state).toBe('working');
    play.last.hear({ is: 'says', words: 'Good morning.' });
    play.last.hear({ is: 'rests' });
    expect(now().state).toBe('resting');
    expect(one.read().map((s) => s.who)).toEqual(['patron', 'director']);
    one.end();
  });
  it('takes words while he works, in one session, and the same message once', async () => {
    const play = player();
    const { one, now } = open(play);
    one.say('One', { id: id(1) });
    one.say('Two', { id: id(2) });
    one.say('Two', { id: id(2) });
    await soon(() => expect(play.last?.sent.join()).toContain('Two'));
    one.say('Three', { id: id(3) });
    await soon(() => expect(play.last.sent.at(-1)).toMatch(/^Three\n\n\[The site: they wrote this while you work/));
    const told = (h: Heard) => { play.last.hear(h); return now().doing; };
    expect([told({ is: 'does', id: 's1', tool: 'Bash', input: {} }), told({ is: 'thinks' }), told({ is: 'writes', tool: 'Write' }), told({ is: 'writes' })]).toEqual(['Running a command', undefined, 'Writing a file', 'Writing']);
    expect(play.starts).toHaveLength(1);
    expect(one.read()).toHaveLength(3);
    one.end();
  });
  it('lets go of a long step when they write, and not of a short one', async () => {
    const play = player();
    const { one } = open(play);
    one.say('Go', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    play.last.hear({ is: 'does', id: 's1', tool: 'Bash', input: {} });
    one.say('Are you there?', { id: id(2) });
    await soon(() => expect(play.last.sent).toHaveLength(2));
    // What it thought about already is no sign that it has their words.
    play.last.hear({ is: 'thinks' });
    await soon(() => expect(play.last.letGo).toBeGreaterThan(0));
    play.last.hear({ is: 'thinks', anew: true });
    const so = play.last.letGo;
    one.say('And now?', { id: id(3) });
    await soon(() => expect(play.last.sent).toHaveLength(3));
    // The step was over by itself, and it has their words.
    play.last.hear({ is: 'thinks', anew: true });
    await new Promise((r) => setTimeout(r, 1200));
    expect(play.last.letGo).toBe(so);
    one.end();
  });
  it('puts a question before them, and hands back what they said, once', async () => {
    const play = player();
    const { one, now } = open(play);
    one.say('Go', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    const answers: unknown[] = [];
    const asks = (more: object) => play.last.hear({ is: 'asks', id: 't1', tool: 'Bash', input: { command: 'rm a' }, maker: false, answer: (...a) => { answers.push(a); }, ...more });
    asks({ forGood: 'the command "rm a"' });
    expect(now().asked).toMatchObject([{ words: 'The director wants to run a command', detail: 'rm a', forGood: 'the command "rm a"' }]);
    const q = now().asked[0].id;
    expect(one.answer(q, true, true)).toBe(true);
    expect(one.answer(q, true)).toBe(false);
    expect(answers).toEqual([[true, true]]);
    expect(one.read().at(-1)).toMatchObject({ kind: 'answer', to: q, yes: true, words: 'Yes, and don\'t ask again for the command "rm a"' });
    // Not offered: a page that sends it all the same gets a plain yes.
    asks({ id: 't2' });
    one.answer(now().asked[0].id, true, true);
    expect(answers[1]).toEqual([true, false]);
    asks({ id: 't3' });
    play.last.hear({ is: 'withdrawn', id: 't3' });
    expect(now().asked).toEqual([]);
    one.end();
  });
  it('stops him when asked, and says so', async () => {
    const play = player();
    const { one, now, words } = open(play);
    await one.stop();
    one.say('Go', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    const done = [one.stop(), one.stop()];
    play.last.hear({ is: 'says', words: 'Half a' });
    play.last.hear({ is: 'rests' });
    await Promise.all(done);
    expect([play.last.stopped, now().state, words().slice(-2)]).toEqual([1, 'resting', ['director: Half a', 'site: Stopped.']]);
    one.end();
  });
  it('never writes down a key he repeats', async () => {
    const play = player();
    const { one } = open(play);
    one.say('Go', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    play.last.hear({ is: 'says', words: `It is ghp_${'k3'.repeat(18)}` });
    expect(readFileSync(join(f.root, talkFile()), 'utf8')).not.toContain('ghp_');
    one.end();
  });
});

describe('after a new start of its program', () => {
  it('goes on with the same session, and hands over what had no answer and who was cut off', async () => {
    const before = player();
    const first = open(before);
    first.one.say('Paint the quay', { id: id(1) });
    await soon(() => expect(before.last?.sent).toHaveLength(1));
    before.last.hear({ is: 'session', id: 's-1' });
    before.last.hear({ is: 'atWork', list: [{ id: 'a', what: 'paint the quay', maker: true }] });
    first.one.end();
    const after = player();
    const second = open(after);
    second.one.wake();
    await soon(() => expect(after.last?.sent).toHaveLength(1));
    expect(after.last.order.resume).toBe('s-1');
    expect(after.last.sent[0]).toMatch(/started again[\s\S]*paint the quay[\s\S]*Paint the quay/);
    second.one.end();
  });
  it('starts nothing when nothing was open', async () => {
    const before = player();
    const first = open(before);
    first.one.say('Hello', { id: id(1) });
    await soon(() => expect(before.last?.sent).toHaveLength(1));
    before.last.hear({ is: 'session', id: 's-1' });
    before.last.hear({ is: 'says', words: 'Hello.' });
    before.last.hear({ is: 'rests' });
    first.one.end();
    const after = player();
    const second = open(after);
    second.one.wake();
    second.one.say('More', { id: id(2) });
    await soon(() => expect(after.last?.sent).toEqual(['More']));
    expect(after.starts).toHaveLength(1);
    second.one.end();
  });
  it('begins a new one where the old session is lost, tells it the talk, and says so', async () => {
    keptIn(f.root).write({ session: 'gone' });
    talkIn(f.root).add({ id: id(1), at: '2027-03-02 14:05', who: 'director', words: 'The old words' });
    const play = player();
    const { one, words } = open(play);
    one.say('Still there?', { id: id(2) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    play.last.hear({ is: 'ended', text: 'No conversation found with session ID: gone' });
    await soon(() => expect(play.starts).toHaveLength(2));
    await soon(() => expect(play.last.sent).toHaveLength(1));
    expect(play.last.order.resume).toBeUndefined();
    expect(play.last.sent[0]).toMatch(/The old words[\s\S]*Still there\?$/);
    expect(words().at(-1)).toContain('a new director has begun');
    one.end();
  });
  it('writes on after half a line', () => {
    mkdirSync(join(f.root, 'studio/record'), { recursive: true });
    writeFileSync(join(f.root, talkFile()), '{"id":"m-');
    const talk = talkIn(f.root);
    talk.add({ id: id(1), at: '2027-03-02 14:05', who: 'patron', words: 'whole' });
    talk.add({ id: id(2), at: '2027-03-02 14:05', who: 'patron', words: 'two' });
    expect(talk.read().map((s) => s.words)).toEqual(['whole', 'two']);
  });
});

describe('when it goes wrong', () => {
  it('says that the program is missing, keeps the words, and hands them over when asked again', async () => {
    let missing = true;
    const play = player(() => (missing ? Object.assign(new Error('Cannot find package'), { code: 'ERR_MODULE_NOT_FOUND' }) : undefined));
    const { one, now } = open(play);
    one.say('Hello', { id: id(1) });
    await soon(() => expect(now().trouble?.kind).toBe('missing'));
    expect(now().state).toBe('asleep');
    missing = false;
    one.again();
    await soon(() => expect(play.last?.sent[0]).toContain('Hello'));
    expect(now().trouble).toBeUndefined();
    one.end();
  });
  it('says that the limit is reached, and that he is gone when he is', async () => {
    const play = player();
    const { one, now } = open(play);
    one.say('Hello', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    play.last.hear({ is: 'trouble', error: 'rate_limit', text: '' });
    expect(now()).toMatchObject({ state: 'resting', trouble: { kind: 'limit' } });
    play.last.hear({ is: 'ended', text: 'exited with code 1' });
    expect(now()).toMatchObject({ state: 'asleep', trouble: { kind: 'limit' } });
    one.end();
  });
  it('is not troubled by a request that is sent again by itself, and writes down an error without a name', async () => {
    const play = player();
    const { one, now } = open(play);
    const down = vi.spyOn(console, 'error').mockImplementation(() => {});
    one.say('Hello', { id: id(1) });
    await soon(() => expect(play.last?.sent).toHaveLength(1));
    play.last.hear({ is: 'retries', error: 'unknown', text: '' });
    expect(now().trouble).toBeUndefined();
    play.last.hear({ is: 'retries', error: 'overloaded', text: '' });
    expect(now().trouble?.kind).toBe('busy');
    play.last.hear({ is: 'thinks', anew: true });
    expect(now().trouble).toBeUndefined();
    play.last.hear({ is: 'rests' });
    play.last.hear({ is: 'retries', error: 'overloaded', text: '' });
    expect(now().trouble).toBeUndefined();
    play.last.hear({ is: 'trouble', error: 'invalid_request', text: 'the lantern is too long' });
    expect(now().trouble?.kind).toBe('other');
    expect(down.mock.calls.flat().join(' ')).toContain('invalid_request: the lantern is too long');
    down.mockRestore();
    one.end();
  });
});

it('says so where the program of the director is too old for what is asked', async () => {
  await expect(newer(Promise.reject(new Error('the director\'s program does not know "compact"')))).rejects.toThrow('still an older one');
  await expect(newer(Promise.reject(new Error('gone')))).rejects.toThrow('gone');
  await newer(undefined);
});

describe('at the door', () => {
  const door: Door = { port: 0 };
  const play = player();
  let own: ReturnType<typeof fixture>;
  let server: ReturnType<typeof serve>;
  let token = '';
  let end = () => {};
  beforeAll(async () => {
    own = fixture();
    const one = director({ root: own.root, runner: play.runner, talk: talkIn(own.root), kept: keptIn(own.root), model: '', file: talkFile(), instructions: () => 'You direct.', moment: async ({ second }) => `cache/frame-${second}.jpg` });
    const ctx = { ...context(own.root), director: directorDoor(own.root, one) };
    token = ctx.director.token;
    end = ctx.director.end;
    server = serve(ctx, door, own.root);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
  });
  afterAll(() => { end(); server.close(); server.closeAllConnections(); own.remove(); });
  afterEach(() => { delete door.password; production.readonly = false; });

  /** `lines`: a line that stays open is read until it has said its first words. */
  function ask(what: string, headers: Record<string, string> = {}, post?: unknown): Promise<{ status: number; body: string }> {
    const local = `127.0.0.1:${door.port}`;
    return new Promise((done, fail) => {
      const data = post === undefined ? undefined : JSON.stringify(post);
      const req = request({ host: '127.0.0.1', port: door.port, path: `/api/director/${what}`, method: data ? 'POST' : 'GET',
        headers: { host: local, ...(data ? { 'content-type': 'application/json', origin: `http://${local}`, [TOKEN_HEADER]: token } : {}), ...headers } }, (res) => {
        let body = '';
        res.on('data', (c) => { body += c; if (what === 'events' && body.includes('\n\n')) { done({ status: res.statusCode!, body }); req.destroy(); } });
        res.on('end', () => done({ status: res.statusCode!, body }));
      });
      req.on('error', fail);
      req.end(data);
    });
  }
  const hello = (n: number) => ({ id: id(n), words: 'Hello' });
  const nothing = () => expect(existsSync(join(own.root, talkFile()))).toBe(false);

  it.each<[string, Record<string, string>]>([
    ['a page of another site', { origin: 'https://evil.example' }],
    ['a page of another program on this computer', { origin: 'http://localhost:3000' }],
    ['the same, as the browser marks it', { 'sec-fetch-site': 'same-site' }],
    ['a name that was turned to this computer', { host: 'evil.example', origin: 'http://evil.example' }],
    ['one that has no Origin', { origin: '' }],
    ['a form', { 'content-type': 'text/plain' }],
    ['one without the token', { [TOKEN_HEADER]: '' }],
    ['one with the token of an earlier start', { [TOKEN_HEADER]: 'f'.repeat(64) }],
    ['one that came through a proxy', { 'x-forwarded-for': '1.2.3.4' }],
  ])('%s is refused, and nothing is written', async (_, headers) => {
    expect((await ask('say', headers, hello(1))).status).toBe(403);
    nothing();
  });
  it('a site for reading only has no talk', async () => {
    production.readonly = true;
    expect([(await ask('events')).status, (await ask('say', {}, hello(1))).status]).toEqual([403, 403]);
    nothing();
  });
  it('behind a password only who has it gets the line and its token', async () => {
    door.password = 'a long enough one';
    const has = { host: 'site.example.com', authorization: `Basic ${Buffer.from('me:a long enough one').toString('base64')}` };
    expect((await ask('events', { host: 'site.example.com' })).status).toBe(401);
    const { status, body } = await ask('events', has);
    expect([status, body.includes(token)]).toEqual([200, true]);
  });
  it('what is not in its shape is refused', async () => {
    const say = async (more: object) => (await ask('say', {}, { ...hello(1), ...more })).status;
    expect([await say({ words: ' ' }), await say({ id: 'x' }), await say({ words: 'x'.repeat(20_001) }), await say({ on: { file: '../../secret.png' } }), await say({ on: { file: 'studio/none.png' } }),
      await say({ on: { thing: '../a' } }), await say({ on: { second: -1 } }), await say({ pictures: ['no-such-picture'] }), (await ask('answer', {}, { id: id(1), yes: 'yes' })).status, (await ask('answer', {}, { id: id(1), yes: true })).status, (await ask('nothing', {}, {})).status])
      .toEqual(Array(11).fill(400));
    nothing();
  });
  it('the page of this site gets through, and its words are written and handed over', async () => {
    const { body } = await ask('events', { 'sec-fetch-site': 'same-origin' });
    expect(JSON.parse(body.slice(6))).toMatchObject({ token, whole: true, said: [], standing: { state: 'asleep' } });
    const said = await ask('say', { 'sec-fetch-site': 'same-origin' }, { ...hello(1), on: { thing: 'quay-gate', file: 'studio/output/opening/quay-gate/door.mp4', second: 2.5 } });
    expect(said.status).toBe(200);
    await soon(() => expect(play.last?.sent[0]).toContain('`cache/frame-2.5.jpg`'));
    expect(readFileSync(join(own.root, talkFile()), 'utf8')).toContain('"second":2.5');
  });
  it('a step comes in small with its message, and whole when it is opened', async () => {
    play.last.hear({ is: 'does', id: 'toolu_1', tool: 'Bash', input: { command: 'count the gulls' } });
    play.last.hear({ is: 'did', id: 'toolu_1', wrong: false, text: 'seven' });
    const { steps } = JSON.parse((await ask('events')).body.slice(6)) as News;
    expect(steps).toMatchObject([{ id: 'toolu_1', after: id(1), words: 'Running a command' }]);
    expect(JSON.stringify(steps)).not.toContain('gulls');
    expect(JSON.parse((await ask('earlier')).body).steps).toEqual(steps);
    const whole = await ask('steps/toolu_1');
    expect([whole.status, JSON.parse(whole.body)]).toMatchObject([200, { step: { asked: 'count the gulls', said: 'seven' } }]);
    expect([(await ask('steps/toolu_2')).status, (await ask('steps/..%2Fa')).status, (await ask('steps/toolu_1', { 'sec-fetch-site': 'same-site' })).status]).toEqual([404, 404, 403]);
  });
  it('the memory is made shorter only by the page of this site, at a size it can have', async () => {
    const status = async (what: string, post: object, headers = {}) => (await ask(what, headers, post)).status;
    expect([await status('compact', {}, { [TOKEN_HEADER]: '' }), await status('compact-at', { tokens: 150_000 }, { [TOKEN_HEADER]: '' })]).toEqual([403, 403]);
    expect([await status('compact-at', {}), await status('compact-at', { tokens: 99_999 }), await status('compact-at', { tokens: '150000' }), await status('compact-at', { tokens: 2_000_000 })]).toEqual([400, 400, 400, 400]);
    expect([await status('compact-at', { tokens: 150_000 }), await status('compact-at', { tokens: null }), await status('compact', {})]).toEqual([200, 200, 200]);
  });
});

describe('without the Agent SDK', () => {
  it('only one file names it, and that file loads it when it is asked to start', () => {
    const file = readFileSync(join(import.meta.dirname, '..', 'server', 'director', 'claude.ts'), 'utf8');
    expect([...file.matchAll(/^import (?!type ).*claude-agent-sdk/gm)]).toHaveLength(0);
    expect(file).toContain("await import('@anthropic-ai/claude-agent-sdk')");
  });
});
