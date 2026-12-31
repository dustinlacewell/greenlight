/** The director at the other end of the line: over a real pipe, with a session that only plays one. */
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { News, Standing } from '../shared/director.ts';
import { director, type Director } from '../server/director/director.ts';
import { farDirector, type Way } from '../server/director/far.ts';
import { house, type House } from '../server/director/house.ts';
import { hostFile, keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import { lineOfProduction, type Talker } from '../server/director/link.ts';
import type { Heard, Runner } from '../server/director/runner.ts';
import { hostsEnv, versionOf } from '../server/director/start.ts';
import { fixture } from './fixture.ts';

const id = (n: number) => `m-${String(n).padStart(12, '0')}`;
const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 5000 });
const SITE = join(import.meta.dirname, '..');

let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends.splice(0)) end(); f.remove(); });

function program(version = 'v1') {
  const line = `${lineOfProduction(f.root)}-${randomBytes(4).toString('hex')}`;
  const all: { one: Director; here?: House; sent: string[]; hear: (h: Heard) => void; ended: boolean }[] = [];
  const start = async (its = version) => {
    const mine: (typeof all)[number] = { one: undefined!, sent: [], hear: () => {}, ended: false };
    const runner: Runner = async (_, hear) => { mine.hear = hear; return { send: (w) => { mine.sent.push(w); }, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, async size() { return undefined; }, compact() {}, end() {} }; };
    mine.one = director({ root: f.root, runner, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '' });
    all.push(mine);
    mine.here = await house(mine.one, { line, version: its, ended: () => { mine.ended = true; }, alone: 400, calm: 60, look: 20 });
    ends.push(mine.here.end);
    return mine;
  };
  function site(its = version, more: Partial<Way> = {}): { far: Talker; now(): Standing; news: News[] } {
    const far = farDirector({ line: () => line, version: () => its, start: () => { void start(its).catch(() => {}); }, owed: () => false, brief: 0, ...more });
    const news: News[] = [];
    let { standing } = far.listen((n) => { news.push(n); if (n.standing) standing = n.standing; });
    ends.push(far.end);
    return { far, now: () => standing, news };
  }
  return { all, start, site, line };
}

describe('the site and the director\'s program', () => {
  it('starts it with the first words only, and hears what it says', async () => {
    const p = program();
    const { far, now, news } = p.site();
    far.wake();
    await new Promise((r) => setTimeout(r, 150));
    expect(p.all).toHaveLength(0);
    expect(await far.say('Hello', { id: id(1) })).toMatchObject({ who: 'patron', words: 'Hello' });
    await soon(() => expect(p.all[0].sent[0]).toContain('Hello'));
    p.all[0].hear({ is: 'says', words: 'Good morning. ☀' });
    await soon(() => expect(news.flatMap((n) => n.said ?? []).map((s) => s.words)).toEqual(['Hello', 'Good morning. ☀']));
    expect(now().state).toBe('working');
  });
  it('a site that does not lead takes the program as it is, and starts none', async () => {
    const p = program('v1');
    const aside = p.site(undefined, { version: () => undefined, start: () => {}, patience: 300 });
    await expect(aside.far.say('Hello', { id: id(1) })).rejects.toThrow();
    expect(p.all).toHaveLength(0);
    await p.start('v2');
    const later = p.site(undefined, { version: () => undefined, start: () => {} });
    await later.far.say('Hello again', { id: id(2) });
    await new Promise((r) => setTimeout(r, 200)); // longer than one asked to leave stays with nothing in hand
    expect([p.all.length, p.all[0].ended]).toEqual([1, false]);
  });
  it('the site ends and begins anew, and the director and its maker work on', async () => {
    const p = program();
    const first = p.site();
    await first.far.say('Paint', { id: id(1) });
    await soon(() => expect(p.all[0].sent).toHaveLength(1));
    p.all[0].hear({ is: 'atWork', list: [{ id: 'a', what: 'paint the quay', maker: true }] });
    first.far.end();
    await new Promise((r) => setTimeout(r, 700)); // longer than it stays alone with nothing in hand
    const second = p.site();
    second.far.wake();
    await soon(() => expect(second.now()).toMatchObject({ state: 'working', atWork: [{ what: 'paint the quay' }] }));
    expect([p.all.length, p.all[0].ended]).toEqual([1, false]);
  });
  it('a newer site has it leave, but not before nothing is in hand', async () => {
    const p = program();
    await p.site('v1').far.say('Go', { id: id(1) });
    await soon(() => expect(p.all[0].sent).toHaveLength(1));
    const { far, now } = p.site('v2');
    far.wake();
    await soon(() => expect(now().state).toBe('working'));
    p.all[0].hear({ is: 'atWork', list: [{ id: 'a', what: 'paint', maker: true }] });
    p.all[0].hear({ is: 'rests' });
    await new Promise((r) => setTimeout(r, 200));
    expect(p.all[0].ended).toBe(false);
    p.all[0].hear({ is: 'atWork', list: [] });
    await soon(() => expect(p.all[0].ended).toBe(true));
    await soon(() => expect(now().state).toBe('asleep'));
    await far.say('More', { id: id(2) });
    await soon(() => expect(p.all[1].sent.join()).toContain('More'));
  });
  it('one that leaves as soon as it is asked is followed by the next, where one must be there', async () => {
    const p = program();
    await p.start('v1');
    await new Promise((r) => setTimeout(r, 150)); // nothing was in hand for a while: it goes at once
    const newer = p.site('v2', { owed: () => true, brief: 3000 });
    await soon(() => expect(p.all).toHaveLength(2));
    await soon(() => expect(newer.now().state).toBe('asleep'));
    expect([p.all[0].ended, newer.now().trouble]).toEqual([true, undefined]);
  });
  it('ends by itself when no site is there and nothing is in hand', async () => {
    const p = program();
    const mine = await p.start();
    await soon(() => expect(mine.ended).toBe(true));
  });
  it('one production has one: a second program finds the line taken, and two sites hear the same', async () => {
    const p = program();
    await p.start();
    const [a, b] = [p.site(), p.site()];
    await expect(p.start()).rejects.toMatchObject({ code: 'EADDRINUSE' });
    await a.far.say('Hello', { id: id(1) });
    await soon(() => expect(b.news.flatMap((n) => n.said ?? [])).toMatchObject([{ words: 'Hello' }]));
  });
  it('what was asked while the line broke is asked again, and counts once', async () => {
    const p = program();
    const { far } = p.site();
    await far.say('One', { id: id(1) });
    const two = far.say('Two', { id: id(2) });
    p.all[0].here!.end();
    expect(await two).toMatchObject({ words: 'Two' });
    expect(talkIn(f.root).read().map((s) => s.words)).toEqual(['One', 'Two']);
  });
  it('says so when the program does not start, or falls each time', async () => {
    const p = program();
    const none = p.site('v1', { start: () => {}, patience: 200 });
    await expect(none.far.say('Hello', { id: id(1) })).rejects.toThrow('does not start');
    expect(none.now().trouble?.kind).toBe('program');
    const falls = p.site('v1', { start: () => { void p.start().then((m) => setTimeout(() => m.here!.end(), 200)); }, owed: () => true, brief: 1000 });
    falls.far.wake();
    await soon(() => expect(falls.now().trouble?.kind).toBe('program'));
    expect(p.all).toHaveLength(1);
  });
});

describe('the program itself', () => {
  it('begins, takes the line of its production, and says where it runs from', async () => {
    f.put('greenlight.json', '{}');
    const child = spawn(process.execPath, [join(SITE, 'server/director/host.ts'), 'v-test'], { cwd: f.root, env: hostsEnv(process.env, f.root), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    try {
      await vi.waitFor(() => expect(out).toContain('begins'), { timeout: 15_000 });
      const socket = connect(lineOfProduction(f.root));
      const [hello] = await once(socket, 'data');
      expect(JSON.parse(String(hello))).toMatchObject({ hello: { version: 'v-test', standing: { state: 'asleep' } } });
      socket.destroy();
      expect(existsSync(hostFile(f.root))).toBe(true);
      expect(JSON.parse(readFileSync(hostFile(f.root), 'utf8'))).toMatchObject({ pid: child.pid });
    } finally { child.kill(); await once(child, 'exit'); }
  });
  it('is one of yesterday when the code or the settings are other ones', () => {
    expect(versionOf('a')).toBe(versionOf('a'));
    expect(versionOf('a')).not.toBe(versionOf('b'));
  });
  it('gets whole paths and no password', () => {
    const env = hostsEnv({ GREENLIGHT_PASSWORD: 'x', GREENLIGHT_CACHE: 'small' }, 'film', '/work');
    expect(env['GREENLIGHT_PASSWORD']).toBeUndefined();
    expect(env['GREENLIGHT_CACHE']).toMatch(/work[\\/]small$/);
    expect(env['GREENLIGHT_PRODUCTION']).toMatch(/work[\\/]film$/);
  });
});
