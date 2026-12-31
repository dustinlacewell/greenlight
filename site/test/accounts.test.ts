/** The accounts: where their folders lie, that no login is opened, how a talk is taken along, and how a switch goes, is taken back, or fails. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STANDARD } from '../shared/accounts.ts';
import { TOKEN_HEADER, type AtWork, type Standing } from '../shared/director.ts';
import { accountsOf } from '../server/accounts/accounts.ts';
import { stateIn, type Told } from '../server/accounts/ask.ts';
import { carrySession } from '../server/accounts/carry.ts';
import { readInUse, readList, writeInUse, writeList } from '../server/accounts/file.ts';
import { cleaned, samePlace, shown, signInLine, standardFolder } from '../server/accounts/places.ts';
import { allowance } from '../server/allowance/allowance.ts';
import { director } from '../server/director/director.ts';
import { directorsEnv } from '../server/director/env.ts';
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import type { Heard, Order } from '../server/director/runner.ts';
import { context, serve } from '../server/http/app.ts';
import { directorDoor } from '../server/http/director.ts';
import type { Door } from '../server/http/guard.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
const later = (ms = 40) => new Promise((r) => setTimeout(r, ms));
let f: ReturnType<typeof fixture>;
let home: string;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); home = mkdtempSync(join(tmpdir(), 'greenlight-home-')); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); rmSync(home, { recursive: true, force: true }); });
/** A folder Claude Code has worked in. */
function claude(name: string): string {
  mkdirSync(join(home, name, 'projects'), { recursive: true });
  writeFileSync(join(home, name, 'settings.json'), '{}');
  return join(home, name);
}
const OUT: Told = { state: 'signed-out' };
const IN: Told = { state: 'signed-in', limits: { used: 12, resets: 5 } };

describe('the folder of an account', () => {
  it('is cleaned, compared and shown', () => {
    expect(cleaned(`  "${join(home, 'second')}/" `, home)).toBe(join(home, 'second'));
    expect(cleaned('~/second', home)).toBe(join(home, 'second'));
    expect(['', 'second', './second', '~other/x', 'a\nb'].map((t) => cleaned(t, home))).toEqual(Array(5).fill(undefined));
    expect([samePlace('C:\\A\\b', 'c:/a/B', 'win32'), samePlace('/a/b', '/a/B', 'linux')]).toEqual([true, false]);
    expect([shown('C:\\Users\\me\\second', 'C:\\Users\\me', 'win32'), shown('D:\\second', 'C:\\Users\\me', 'win32'), shown('/home/men/x', '/home/me', 'linux')]).toEqual(['~/second', 'D:/second', '/home/men/x']);
    expect([standardFolder({}, home), standardFolder({ CLAUDE_CONFIG_DIR: 'X' }, home)]).toEqual([join(home, '.claude'), 'X']);
  });
  it('is signed in with one line', () => {
    expect(signInLine()).toBe('claude auth login');
    expect(signInLine('C:\\a b\\second', 'win32')).toBe('cmd /c "set CLAUDE_CONFIG_DIR=C:\\a b\\second&& claude auth login"');
    expect(signInLine("/home/o'x", 'linux')).toBe("CLAUDE_CONFIG_DIR='/home/o'\\''x' claude auth login");
  });
  it('is told to Claude Code only where it is not the standard one, and then no other login goes before it', () => {
    const env = { PATH: 'p', ANTHROPIC_API_KEY: 'k', CLAUDE_CODE_OAUTH_TOKEN: 't' };
    expect(directorsEnv(env)).toEqual(env);
    expect(directorsEnv(env, 'X')).toEqual({ PATH: 'p', CLAUDE_CONFIG_DIR: 'X' });
  });
  it('is signed out only where Claude Code says that there is nobody', () => {
    expect([stateIn({ tokenSource: 'none', apiProvider: 'firstParty' }), stateIn({ subscriptionType: 'x', apiProvider: 'firstParty' }), stateIn({ tokenSource: 'none', apiProvider: 'bedrock' }),
      stateIn({ tokenSource: 'none', apiKeySource: 'env' }), stateIn(undefined)]).toEqual(['signed-out', 'signed-in', 'signed-in', 'signed-in', 'unknown']);
  });
});

describe('the list', () => {
  const list = (ask: (folder?: string) => Promise<Told> = async () => IN, now = () => 1000) => accountsOf({ root: f.root, home, env: {}, ask, now });
  it('begins with the standard login, answers at once, and knows more later', async () => {
    const one = list();
    const first = one.all({}, true).accounts;
    expect(first).toEqual([{ id: STANDARD, name: 'Standard', folder: '~/.claude', fixed: true, inUse: true, state: 'unknown', looking: true }]);
    await soon(() => expect(one.all({}).accounts[0]).toMatchObject({ state: 'signed-in', limits: IN.limits, limitsAt: 1000 }));
    expect(one.all({}).accounts[0].looking).toBeUndefined();
  });
  it('takes a folder Claude Code has worked in, or an empty one, once', async () => {
    const second = claude('second');
    mkdirSync(join(home, 'new'));
    mkdirSync(join(home, 'pictures'));
    writeFileSync(join(home, 'pictures', 'a.png'), '');
    const one = list(async (folder) => (folder === second ? OUT : IN));
    expect(await one.check('~/second')).toMatchObject({ answer: 'signed-out', folder: '~/second', command: expect.stringContaining('claude auth login') });
    expect([(await one.check('~/new')).answer, (await one.check('~/pictures')).answer, (await one.check('~/nowhere')).answer]).toEqual(['found', 'not-claude', 'missing']);
    one.add('Second', '~/second');
    expect(await one.check(second)).toEqual({ answer: 'on-list', folder: '~/second', name: 'Second' });
    for (const [name, folder] of [['Again', second], ['second', '~/new'], ['', '~/new'], ['x'.repeat(41), '~/new'], ['P', '~/pictures'], ['N', '~/nowhere'], ['R', 'new']]) expect(() => one.add(name, folder)).toThrow();
    const [, added] = one.all({}).accounts;
    one.change(added.id, { name: ' Other  one ' });
    expect(readList(f.root)).toEqual([{ id: STANDARD, name: 'Standard' }, { id: added.id, name: 'Other one', folder: second }]);
    await soon(() => expect(one.all({}).accounts[1]).toMatchObject({ state: 'signed-out', command: expect.any(String) }));
    rmSync(second, { recursive: true });
    expect(one.all({}).accounts[1].state).toBe('gone');
    expect(() => one.ready(added.id)).toThrow();
  });
  it('lets go of an account that is not in use, and leaves its folder', () => {
    const second = claude('second');
    const one = list();
    one.add('Second', second);
    const { id } = readList(f.root)[1];
    expect(() => one.remove(STANDARD, {})).toThrow();
    expect(() => one.remove(id, { account: { id } })).toThrow();
    expect(() => one.remove(id, { account: { id: STANDARD, waiting: { to: id, step: 'saving', makers: 0, programs: 0 } } })).toThrow();
    one.remove(id, { account: { id: STANDARD } });
    expect([readList(f.root).length, existsSync(join(second, 'settings.json'))]).toEqual([1, true]);
  });
  it('forgets the numbers of the account before', async () => {
    let [who, asked] = ['a', 0];
    const ask = allowance(async () => { asked++; return { used: who === 'a' ? 90 : 5, resets: 1 }; }, () => 1000, () => {}, () => who);
    expect([(await ask())?.used, (await ask())?.used, asked]).toEqual([90, 90, 1]);
    who = 'b';
    expect((await ask())?.used).toBe(5);
  });
});

describe('a talk that is taken along', () => {
  const ID = '0f0e0d0c-1111-2222-3333-444455556666';
  const put = (path: string, text: string) => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, text); };
  it('comes whole, with all of its own and nothing else, and again when it has grown', async () => {
    const [from, to] = [claude('first'), claude('second')];
    const at = (top: string, ...rest: string[]) => join(top, 'projects', 'P--film', ...rest);
    put(at(from, `${ID}.jsonl`), 'one\n');
    put(at(from, ID, 'subagents', 'agent-a.jsonl'), 'maker');
    put(at(from, 'another.jsonl'), 'another talk');
    put(at(from, 'memory', 'MEMORY.md'), 'memory');
    put(join(from, '.credentials.json'), 'never');
    put(join(to, 'settings.json'), 'theirs');
    await carrySession(ID, from, to);
    expect(readdirSync(at(to)).sort()).toEqual([ID, `${ID}.jsonl`]);
    expect([readFileSync(at(to, `${ID}.jsonl`), 'utf8'), readFileSync(at(to, ID, 'subagents', 'agent-a.jsonl'), 'utf8')]).toEqual(['one\n', 'maker']);
    expect(readdirSync(to).sort()).toEqual(['projects', 'settings.json']);
    expect(readFileSync(join(to, 'settings.json'), 'utf8')).toBe('theirs');
    // Back again: what grew there comes along, and what has not changed is not copied anew.
    writeFileSync(at(to, `${ID}.jsonl`), 'one\ntwo\n');
    utimesSync(at(from, ID, 'subagents', 'agent-a.jsonl'), 4e9, 4e9);
    const kept = statSync(at(from, ID, 'subagents', 'agent-a.jsonl')).mtimeMs;
    await carrySession(ID, to, from);
    expect([readFileSync(at(from, `${ID}.jsonl`), 'utf8'), statSync(at(from, ID, 'subagents', 'agent-a.jsonl')).mtimeMs]).toEqual(['one\ntwo\n', kept]);
    expect(existsSync(at(from, 'another.jsonl'))).toBe(true);
  });
  it('is not made up where it is missing', async () => {
    const [from, to] = [claude('first'), claude('second')];
    await expect(carrySession(ID, from, to)).rejects.toThrow('not found');
    await expect(carrySession('../x', from, to)).rejects.toThrow();
    expect(readdirSync(join(to, 'projects'))).toEqual([]);
  });
});

const MAKER: AtWork = { id: 't1', what: 'paint the quay', maker: true };
const SLOW: AtWork = { id: 't2', what: 'cut the stone', maker: true };
const PROGRAM: AtWork = { id: 'b1', what: 'a server', maker: false };
const SECOND = { id: 'a-2', name: 'Second', folder: 'second-folder' };
function open({ told = IN, carry = async () => {}, opens = () => true, patience = 60_000 }: { told?: Told; carry?: (id: string, from: string, to: string) => Promise<void>; opens?: (order: Order) => boolean; patience?: number } = {}) {
  const orders: Order[] = [];
  const sent: string[] = [];
  const stopped: string[] = [];
  let hear!: (h: Heard) => void;
  const one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '',
    moves: { ask: async () => told, carry, patience, calm: 0, look: 5 },
    runner: async (order, h) => {
      orders.push(order);
      hear = h;
      const works = opens(order);
      if (!works) setTimeout(() => h({ is: 'ended', text: 'No conversation found with session ID: x' }), 0);
      return { send: (w) => { sent.push(w); }, async stop() {}, async stopOne(id) { stopped.push(id); }, async letGo() {}, async use() {}, compact() {}, end() {},
        async size() { if (!works) throw new Error('closed'); return { used: 100 }; } };
    } });
  ends.push(one.end);
  let standing: Standing = one.listen((n) => { if (n.standing) standing = n.standing; }).standing;
  return { one, orders, sent, stopped, now: () => standing, hear: (h: Heard) => hear(h),
    async rest() { one.say('Go', { id: 'm-000000000001' }); await soon(() => expect(sent).toHaveLength(1)); hear({ is: 'session', id: 's-1' }); hear({ is: 'says', words: 'Yes.' }); hear({ is: 'rests' }); } };
}

describe('a switch', () => {
  it('at rest moves the same talk at once, and is kept', async () => {
    const carried: string[][] = [];
    const t = open({ carry: async (...all) => { carried.push(all); } });
    await t.rest();
    expect(t.now().account).toEqual({ id: STANDARD });
    expect(t.one.useAccount(SECOND.id, SECOND.folder)).toBe(true);
    expect(t.now().account?.waiting).toMatchObject({ to: 'a-2', step: 'saving', makers: 0 });
    await soon(() => expect(t.now().account).toEqual({ id: 'a-2' }));
    expect([t.orders[1].resume, t.orders[1].account, carried[0][0], carried[0][2]]).toEqual(['s-1', SECOND.folder, 's-1', SECOND.folder]);
    expect(t.sent).toHaveLength(1);
    t.one.say('Hello', { id: 'm-000000000002' });
    await soon(() => expect(t.sent[1]).toMatch(/another account now[\s\S]*Hello$/));
    expect(readInUse(f.root)).toEqual({ id: 'a-2', folder: SECOND.folder });
  });
  it('winds the makers down, stops the last one, and tells on the other side who they were', async () => {
    const t = open({ patience: 2_000 }); // long enough for what is looked at before it ends, on a busy computer too
    await t.rest();
    t.hear({ is: 'atWork', list: [MAKER, SLOW, PROGRAM] });
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.sent[1]).toMatch(/Save now[\s\S]*t1: paint the quay[\s\S]*t2: cut the stone/));
    expect(t.now().account?.waiting).toMatchObject({ makers: 2, programs: 1, turn: true, until: expect.any(Number) });
    expect([t.stopped, t.one.idle()]).toEqual([[], false]);
    t.hear({ is: 'rests' });
    t.hear({ is: 'atWork', list: [SLOW, PROGRAM] });
    await soon(() => expect(t.stopped).toEqual(['t2']));
    expect(t.orders).toHaveLength(1);
    t.hear({ is: 'atWork', list: [PROGRAM] });
    await soon(() => expect(t.sent[2]).toMatch(/paint the quay \(t1\): ended by itself[\s\S]*cut the stone \(t2\): stopped/));
    expect([t.orders.length, t.now().account, t.now().atWork, t.stopped]).toEqual([2, { id: 'a-2' }, [], ['t2']]);
  });
  it('can be taken back until the move begins', async () => {
    const t = open();
    await t.rest();
    t.hear({ is: 'atWork', list: [MAKER] });
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.sent).toHaveLength(2));
    expect(t.one.stayOnAccount()).toBe(true);
    await soon(() => expect(t.sent[2]).toMatch(/took the move/));
    t.hear({ is: 'atWork', list: [] });
    t.hear({ is: 'rests' });
    await later();
    expect([t.orders.length, t.now().account]).toEqual([1, { id: STANDARD }]);
  });
  it('disturbs nobody where the other account is not signed in', async () => {
    const t = open({ told: OUT });
    await t.rest();
    t.hear({ is: 'atWork', list: [MAKER] });
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.now().account).toEqual({ id: STANDARD, failed: 'this account is not signed in' }));
    expect([t.sent.length, t.orders.length]).toEqual([1, 1]);
  });
  it('that cannot take the talk along leaves the session as it is', async () => {
    const t = open({ carry: async () => { throw new Error('no room.'); } });
    await t.rest();
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.now().account).toEqual({ id: STANDARD, failed: 'no room' }));
    expect([t.orders.length, t.now().state, t.one.idle()]).toEqual([1, 'resting', true]);
  });
  it('that does not open there goes back to the old account, and the talk is never begun anew', async () => {
    const t = open({ opens: (o) => !o.account });
    await t.rest();
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.now().account).toEqual({ id: STANDARD, failed: 'the talk could not be opened there' }));
    await later();
    expect(t.orders.map((o) => [o.account, o.resume])).toEqual([[undefined, undefined], ['second-folder', 's-1'], [undefined, 's-1']]);
    expect([t.now().state, t.now().trouble, keptIn(f.root).read().session, readInUse(f.root).id]).toEqual(['resting', undefined, 's-1', STANDARD]);
    expect(t.one.read().filter((s) => s.who === 'site')).toEqual([]);
  });
  it('whose login is refused at the first words goes back, with the words that had no answer', async () => {
    const t = open();
    await t.rest();
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.now().account?.id).toBe('a-2'));
    t.one.say('Hello', { id: 'm-000000000002' });
    await soon(() => expect(t.sent).toHaveLength(2));
    t.hear({ is: 'trouble', error: 'authentication_failed', text: '' });
    await soon(() => expect(t.now().account).toEqual({ id: STANDARD, failed: 'Claude did not take its login' }));
    expect([t.orders[2].account, t.sent[2]]).toEqual([undefined, expect.stringMatching(/did not come about[\s\S]*Hello$/)]);
  });
  it('of a director who sleeps wakes nobody', async () => {
    const t = open();
    keptIn(f.root).write({ session: 's-1' });
    t.one.useAccount(SECOND.id, SECOND.folder);
    await soon(() => expect(t.now().account).toEqual({ id: 'a-2' }));
    expect([t.orders.length, t.now().state]).toEqual([0, 'asleep']);
  });
});

it('the doors: the list with its token, changes only from the page, one sentence for a no', async () => {
  const t = open();
  const door = directorDoor(f.root, t.one as never, { account: async () => IN });
  const guard: Door = { port: 0 };
  const server = serve({ ...context(f.root), director: door }, guard);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  guard.port = (server.address() as AddressInfo).port;
  const top = `http://127.0.0.1:${guard.port}`;
  const post = async (what: string, body: object, token = door.token) => { const r = await fetch(`${top}/api/director/account-${what}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: top, [TOKEN_HEADER]: token }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  try {
    expect(await (await fetch(`${top}/api/director/accounts`)).json()).toMatchObject({ token: door.token, accounts: [{ id: STANDARD, inUse: true }] });
    expect((await post('add', { name: 'S', folder: claude('second') }, 'x'))[0]).toBe(403);
    expect(await post('add', { name: 'S', folder: join(home, 'nowhere') })).toEqual([400, { error: 'there is no such folder' }]);
    const [, added] = await post('add', { name: 'S', folder: claude('second') });
    expect(added.accounts).toHaveLength(2);
    expect(added.token).toBeUndefined();
    const { id } = added.accounts[1];
    expect((await post('use', { id: 'a-none' }))[0]).toBe(400);
    expect((await post('use', { id }))[1].waiting).toMatchObject({ to: id });
    await soon(() => expect(readInUse(f.root).id).toBe(id));
    expect((await post('remove', { id }))[0]).toBe(400);
    expect((await post('else', {}))[0]).toBe(400);
  } finally { server.close(); }
});
it('what is written wrongly on the disk is the standard login', () => {
  writeInUse(f.root, { id: 'a-2' });
  expect(readInUse(f.root)).toEqual({ id: STANDARD });
  writeList(f.root, [{ id: 'a-2', name: 'No folder' }]);
  expect(readList(f.root)).toEqual([{ id: STANDARD, name: 'Standard' }]);
});
