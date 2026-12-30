/** A director from outside, played through the true commands and files: it is chosen as an account, hears all, says what it has, and may fall at any moment. */
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Outside } from '../../core/formats/outside.ts';
import { signIn } from '../../core/formats/outside.ts';
import { cut, isAway, signed } from '../../core/rules/outside.ts';
import type { Standing } from '../shared/director.ts';
import { accountsOf } from '../server/accounts/accounts.ts';
import { inUseOf, readInUse, readList } from '../server/accounts/file.ts';
import { director } from '../server/director/director.ts';
import { openBox } from '../server/director/inbox/box.ts';
import { keptIn, talkFile, talkIn } from '../server/director/keep.ts';
import { outsideRunner } from '../server/director/outside.ts';
import type { Heard, Order, Runner } from '../server/director/runner.ts';
import { wasAsked } from '../server/write/outside.ts';
import { stepsIn } from '../server/director/steps-file.ts';
import { nowWords } from '../src/director/rows.ts';
import { studio } from './command/studio.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 4000 });
const later = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const id = (n: number) => `m-${String(n).padStart(12, '0')}`;
const ENDS: (() => void)[] = [];
afterEach(() => { for (const end of ENDS.splice(0)) end(); });

/** Our own director beside it: it notes what it is given. */
function own() {
  const starts: { order: Order; sent: string[]; hear: (h: Heard) => void }[] = [];
  const runner: Runner = async (order, hear) => {
    const one = { order, sent: [] as string[], hear };
    starts.push(one);
    return { send: (w) => { one.sent.push(w); }, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, async size() { return { used: 1 }; }, compact() {}, end() {} };
  };
  return { runner, starts };
}

function house(at = { now: Date.now() }) {
  const film = studio({ now: () => new Date(at.now), pause: async (s) => { at.now += s * 1000; await new Promise(setImmediate); } });
  const play = own();
  const noted = join(film.root, 'its-log.jsonl');
  const note = (v: object) => appendFileSync(noted, `${JSON.stringify({ at: new Date(at.now).toISOString(), ...v })}\n`);
  const carried: string[] = [];
  let standing!: Standing;
  const open = () => {
    const box = openBox(film.root);
    const one = director({
      root: film.root, box, runner: play.runner, outside: outsideRunner({ look: 5, now: () => at.now }), talk: talkIn(film.root), kept: keptIn(film.root), model: '', file: talkFile(),
      instructions: (outside?: Outside) => (outside ? `You are ${outside.name}.\n\n---\n\nDirect well.` : 'You direct.'),
      moves: { ask: async () => ({ state: 'signed-in' }), carry: async (session, _, to) => { carried.push(`${session} ${to}`); }, calm: 0, look: 5, patience: 40 },
    });
    ENDS.push(one.end);
    standing = one.listen((news) => { if (news.standing) standing = news.standing; }).standing;
    return { one, box };
  };
  const list = accountsOf({ root: film.root, ask: async () => ({ state: 'signed-in' }) });
  const first = open();
  const words = () => first.one.read().map((s) => `${s.who}: ${s.words}`);
  /** As its bridge writes down a call. */
  const begins = (id: string, summary: string, tool = 'run_command') => note({ phase: 'start', id, tool, summary });
  const ends = (id: string, more: object = {}) => note({ phase: 'end', id, ok: true, ms: 5, ...more });
  const steps = () => stepsIn(film.root).all().map((s) => `${s.words}${s.took === undefined ? ' ...' : s.wrong ? ' !' : ''}`);
  return { ...film, ...first, noted, begins, ends, steps, at, play, carried, list, open, words, now: () => standing,
    async choose(name = 'Ada') {
      if (!readList(film.root).some((a) => a.name === name)) list.addOutside(name, noted);
      const { id, outside } = inUseOf(readList(film.root).find((a) => a.name === name)!);
      first.one.useAccount(id, undefined, outside);
      await soon(() => { expect(readInUse(film.root).outside?.name).toBe(name); expect(standing.account?.waiting).toBeUndefined(); });
    },
    async word() { return /Your word is (\w{4})\./.exec((await film.call('talk', 'start')).out)![1]; } };
}

describe('the talk with one outside', () => {
  it('goes both ways, with pictures, and says honestly how it stands', async () => {
    const h = house();
    expect(await h.call('talk', 'next')).toMatchObject({ code: 1, err: expect.stringContaining('No director from outside directs this production now. The owner chooses one') });
    await h.choose();
    const w = await h.word();
    h.one.say('Show me the boat', { id: id(1) });
    await soon(() => expect(nowWords(h.now())).toBe('Waiting for Ada'));
    const got = await h.call('talk', 'next', '--word', w);
    expect(got.out).toMatch(/^\[1\]\n\[The site: this is the first talk[\s\S]*Show me the boat[\s\S]*--got 2/);
    await soon(() => expect(nowWords(h.now())).toBe('Thinking'));
    h.put('studio/output/a.png', 'x');
    expect((await h.call('talk', 'say', '--word', w, '--got', '2', '![the boat](studio/output/b.png)'))).toMatchObject({ code: 1, err: expect.stringContaining('studio/output/b.png') });
    expect((await h.call('talk', 'say', '--word', w, '--got', '2', '--last', 'Here:\n![the boat](studio/output/a.png)')).out).toBe('Said.');
    await soon(() => expect(h.words()).toEqual(['patron: Show me the boat', 'director: Here:\n![the boat](studio/output/a.png)']));
    await soon(() => expect([h.now().state, nowWords(h.now())]).toEqual(['resting', 'Ready']));
    // It speaks first.
    await h.call('talk', 'say', '--word', w, 'One more thing.');
    await soon(() => expect(h.words().at(-1)).toBe('director: One more thing.'));
    expect(h.play.starts).toHaveLength(0);
  });

  it('hands out again what was not named, and never twice what was', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    const next = async (...more: string[]) => (await h.call('talk', 'next', '--word', w, '--wait', '0', ...more)).out;
    await next();
    await next('--got', '1');
    h.one.say('One', { id: id(1) });
    await soon(async () => expect(await next()).toMatch(/^\[2\]\nOne/));
    expect(await next()).toMatch(/^\[2\]\nOne/);
    // A number that was never handed out names nothing.
    h.one.say('Two', { id: id(2) });
    await soon(async () => expect(await next('--got', '1')).toMatch(/^\[2\]\nOne[\s\S]*\[3\]\nTwo/));
    expect(await next('--got', '99')).toBe(`Nothing new. Ask again: greenlight talk next --word ${w}`);
    await soon(() => expect(h.now().state).toBe('resting'));
  });

  it('waits until something comes', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    const asked = h.call('talk', 'next', '--word', w, '--got', '1', '--wait', '210');
    await later(20);
    h.one.say('Now', { id: id(1) });
    expect((await asked).out).toMatch(/^\[2\]\nNow/);
  });

  it('keeps all of it over a new start of the site\'s program, on both sides', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    h.one.say('One', { id: id(1) });
    await soon(async () => expect((await h.call('talk', 'next', '--word', w)).out).toContain('One'));
    expect(h.one.idle()).toBe(true);
    h.one.end();
    await h.call('talk', 'say', '--word', w, '--got', '2', 'Said while nobody listened.');
    const again = h.open();
    again.one.wake();
    await soon(() => expect(again.one.read().map((s) => s.words)).toEqual(['One', 'Said while nobody listened.']));
    await later();
    expect((await h.call('talk', 'next', '--word', w, '--got', '2', '--wait', '0')).out).toContain('Nothing new.');
    expect(again.one.read()).toHaveLength(2);
  });

  it('brings what waits in the inbox, which is done when that turn is over', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    await h.call('talk', 'next', '--word', w, '--got', '1', '--wait', '0');
    await soon(() => expect(h.now().state).toBe('resting'));
    await h.box.apply({ is: 'came', wakes: [{ id: 'plan:p-1:5', from: 'plan', words: 'Look at the nets.', at: 1 }] });
    h.one.look();
    await soon(async () => expect((await h.call('talk', 'next', '--word', w)).out).toContain('Look at the nets.'));
    expect(h.box.read().items).toMatchObject([{ id: 'plan:p-1:5', state: 'handed' }]);
    await h.call('talk', 'say', '--word', w, '--got', '2', '--last', 'Done.');
    await soon(() => expect([h.box.read().items, Object.keys(h.box.read().done)]).toEqual([[], ['plan:p-1:5']]));
  });

  it('says Stop with the next answer', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    await soon(() => expect(h.now().state).toBe('working'));
    await h.one.stop();
    expect(h.words()).toEqual(['site: Ada is told to stop with its next command.']);
    expect((await h.call('talk', 'say', '--word', w, '--got', '1', 'Still at it.')).out).toContain('the patron pressed Stop');
  });

  it('is told to end after a quarter of an hour of nothing, and then it is away; so it is when nobody hears from it', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    const all: string[] = [];
    for (let k = 0; k < 6; k++) { all.push((await h.call('talk', 'next', '--word', w, '--got', '1', '--wait', '1')).out); h.at.now += 230_000; }
    expect(all.map((out) => /^Nothing for a quarter/.test(out))).toEqual([false, false, false, false, true, false]);
    h.at.now += 11 * 60_000;
    await soon(() => expect(nowWords(h.now())).toMatch(/^Ada is away since \S+/));
    h.one.say('Are you there?', { id: id(1) });
    await soon(() => expect(nowWords(h.now())).toMatch(/^Ada is away since .*\. Your words wait for it$/));
    expect((await h.call('talk', 'next', '--word', w)).out).toContain('Are you there?');
    await soon(() => expect(h.now().outside).toEqual({ name: 'Ada', waits: false }));
  });
});

describe('what it does', () => {
  it('stands on the page in steps, but for its talk with us', async () => {
    const h = house();
    h.begins('old', 'git log');
    h.ends('old');
    await h.choose();
    const w = await h.word();
    h.one.say('Go', { id: id(1) });
    await h.call('talk', 'next', '--word', w);
    h.begins('a', 'node P:/x/command/main.ts board');
    await soon(() => expect(nowWords(h.now())).toBe('Running: greenlight board'));
    h.ends('a');
    await soon(() => expect(nowWords(h.now())).toBe('Thinking'));
    h.begins('b', join(h.root, 'studio/film/notes.md'), 'edit_file');
    h.ends('b', { ok: false, error: 'no such file' });
    h.begins('c', 'greenlight talk say --word abcd "Hello"');
    h.begins('d', '12', 'read_notes');
    h.begins('e', 'curl -H "Authorization: Bearer abcdefghijklmnopqrstuvwxyz"');
    h.begins('f', `echo ${'x'.repeat(386)} ghp_abcdefgh`.slice(0, 400));
    await soon(() => expect(h.steps()).toHaveLength(4));
    expect(h.steps()).toEqual(['Running: greenlight board', 'Editing studio/film/notes.md !', 'Running: curl -H "Authorization: Bearer (a code)" ...', expect.stringMatching(/^Running: echo x+… \.\.\.$/)]);
    const whole = stepsIn(h.root).whole('j-b')!;
    expect([whole.after, whole.kind, whole.asked, whole.said]).toEqual([id(1), 'write', undefined, 'no such file']);
    expect(readFileSync(join(h.root, 'cache/greenlight/director/steps.jsonl'), 'utf8')).not.toMatch(/ghp_|abcdefghijkl/);
  });

  it('after its last words is work, not rest, until nothing more comes', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    h.one.say('Render it', { id: id(1) });
    await h.call('talk', 'next', '--word', w);
    await h.call('talk', 'say', '--word', w, '--got', '2', '--last', 'I am on it.');
    await soon(() => expect(nowWords(h.now())).toBe('Ready'));
    h.at.now += 5000;
    // Looking after a command is no new work.
    h.begins('p', 'c-1', 'read_command');
    await later();
    expect([nowWords(h.now()), h.steps()]).toEqual(['Ready', []]);
    h.begins('a', 'python render.py');
    await soon(() => expect(nowWords(h.now())).toBe('Running: python render.py'));
    h.at.now += 60_000;
    h.ends('a');
    await soon(() => expect(nowWords(h.now())).toBe('Thinking'));
    h.at.now += 60_000;
    await later();
    expect(nowWords(h.now())).toBe('Thinking');
    h.at.now += 61_000;
    await soon(() => expect(nowWords(h.now())).toBe('Ready'));
  });

  it('goes on where the file is cut, begun anew or not there, and where an end never comes', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    h.begins('a', 'one');
    await soon(() => expect(h.steps()).toEqual(['Running: one ...']));
    const line = readFileSync(h.noted, 'utf8');
    h.at.now += 11 * 60_000;
    h.begins('b', 'two');
    await soon(() => expect(h.steps()).toEqual(['Running: one', 'Running: two ...']));
    // Cut to its end: what was told is not told again.
    writeFileSync(h.noted, line);
    h.at.now += 1000;
    await later();
    h.begins('c', 'three');
    await soon(() => expect(h.steps()).toHaveLength(3));
    rmSync(h.noted);
    await later();
    h.at.now += 1000;
    h.begins('d', 'four');
    writeFileSync(h.noted, `${readFileSync(h.noted, 'utf8')}{"half`);
    await soon(() => expect(h.steps().at(-1)).toBe('Running: four ...'));
  });

  it('and every line of it is a sign of life', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    h.at.now += 9 * 60_000;
    h.begins('a', 'one');
    await soon(() => expect(h.steps()).toHaveLength(1));
    h.at.now += 9 * 60_000;
    await later();
    expect(h.now().outside?.away).toBeUndefined();
    h.at.now += 2 * 60_000;
    await soon(() => expect(h.now().outside?.away).toBe(h.at.now - 11 * 60_000));
    wasAsked(h.root, h.at.now);
    await soon(() => expect(h.now().outside?.away).toBeUndefined());
  });
});

describe('the word', () => {
  it('is asked for by both, and without it the handover begins', async () => {
    const h = house();
    await h.choose();
    const no = await h.call('talk', 'say', 'Hello');
    expect(no).toMatchObject({ code: 1, err: expect.stringContaining('Nothing was said: you gave no word.') });
    expect(no.out).toMatch(/^\[The handover of "Low tide" for Ada: part 1 of 1\.\]\n\nYou are Ada\.[\s\S]*Direct well\./);
    const first = await h.word();
    await h.word();
    expect((await h.call('talk', 'next', '--word', first)).err).toContain('your word is not the one that holds now');
    const second = await h.word();
    h.at.now += 4 * 3600_000;
    expect((await h.call('talk', 'next', '--word', second)).err).toContain('your word has run out');
    expect(h.words()).toEqual([]);
  });
  it('comes with the last part, and a page that changes between two of them moves nothing', async () => {
    const h = house();
    await h.choose();
    const long = Array.from({ length: 3000 }, (_, k) => `Line ${k} of the page.`).join('\n');
    const page = join(h.root, 'cache/greenlight/director/outside/handover.md');
    writeFileSync(page, long);
    const parts = [(await h.call('talk', 'next')).out];
    writeFileSync(page, 'short now');
    while (!/Your word is/.test(parts.at(-1)!)) parts.push((await h.call('talk', 'start', String(parts.length + 1))).out);
    expect(parts.length).toBeGreaterThan(2);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(28_000);
    for (let k = 0; k < 3000; k++) expect(parts.join('\n')).toContain(`Line ${k} of the page.`);
    expect((await h.call('talk', 'start', '99')).code).toBe(1);
  });
  it('and the parts joined are the whole', () => {
    const pages = ['a\n\n', `${'b'.repeat(9)}\n\n`, `${'line\n'.repeat(7)}\n`, `${'😀'.repeat(13)}\n`, 'c'];
    for (const most of [2, 5, 11, 12, 1000]) {
      const parts = cut(pages, most);
      expect(parts.join('')).toBe(pages.join(''));
      for (const part of parts) expect([part.length <= most, !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(part)]).toEqual([true, true]);
    }
  });
  it('a broken page of either counts as none', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    h.put('cache/greenlight/director/outside/sign.json', '{');
    h.put('cache/greenlight/director/outside/mail.jsonl', '{"n": 1, "at": 1, "words": "whole"}\n{"n": 2, "wo');
    expect((await h.call('talk', 'next', '--word', w)).out).toMatch(/^\[1\]\nwhole/);
    h.put('cache/greenlight/director/outside/word.json', '');
    expect((await h.call('talk', 'next', '--word', w)).code).toBe(1);
    expect(signIn('[]')).toMatchObject({ at: 0, idle: true });
  });
});

describe('the change', () => {
  it('leaves our own session where it is, and goes on with it when they come back', async () => {
    const h = house();
    h.one.say('Hello', { id: id(1) });
    await soon(() => expect(h.play.starts[0]?.sent).toHaveLength(1));
    const mine = h.play.starts[0];
    for (const heard of [{ is: 'session', id: 's-1' }, { is: 'says', words: 'Good morning.' }, { is: 'rests' }] as Heard[]) mine.hear(heard);
    await h.choose();
    const w = await h.word();
    expect((await h.call('talk', 'next', '--word', w)).out).toMatch(/Another director talked with them before you[\s\S]*Good morning\./);
    await h.call('talk', 'say', '--word', w, '--got', '1', '--last', 'I am here.');
    await soon(() => expect(h.words().at(-1)).toBe('director: I am here.'));
    await soon(() => expect(h.now().state).toBe('resting'));
    expect(h.play.starts).toHaveLength(1);

    h.one.useAccount('standard');
    await soon(() => expect([readInUse(h.root), h.now().outside]).toEqual([{ id: 'standard' }, undefined]));
    expect(await h.call('talk', 'next', '--word', w)).toMatchObject({ code: 1, err: expect.stringContaining('No director from outside') });
    h.one.say('And you?', { id: id(2) });
    await soon(() => expect(h.play.starts[1]?.sent).toHaveLength(1));
    expect(h.play.starts[1].order.resume).toBe('s-1');
    expect(h.play.starts[1].sent[0]).toMatch(/You direct again|you direct again/);
    expect(h.play.starts[1].sent[0]).toMatch(/I am here\.[\s\S]*And you\?$/);
    expect(h.play.starts[1].sent[0]).not.toContain('Good morning.');
    expect(h.carried).toEqual([]);
    expect(keptIn(h.root).read().lent).toBeUndefined();
  });
  it('takes our session along where they come back to another account', async () => {
    const h = house();
    keptIn(h.root).write({ session: 's-1' });
    await h.choose();
    h.one.useAccount('a-2', '/second');
    await soon(() => expect(readInUse(h.root)).toEqual({ id: 'a-2', folder: '/second' }));
    expect(h.carried).toEqual(['s-1 /second']);
  });
  it('does not wait for one that is away, nor for one that does not end', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    await soon(() => expect(h.now().state).toBe('working'));
    h.one.useAccount('standard');
    await later(20);
    expect(readInUse(h.root).outside).toBeDefined();
    h.at.now += 60_000;
    await soon(() => expect(readInUse(h.root).outside).toBeUndefined());
  });
  it('from one outside to another gives nothing of the first to the second', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    h.one.say('For Ada', { id: id(1) });
    await h.call('talk', 'next', '--word', w);
    await h.call('talk', 'say', '--word', w, '--got', '2', '--last', 'Yes.');
    await soon(() => expect(h.now().state).toBe('resting'));
    await h.choose('Grace');
    expect((await h.call('talk', 'next', '--word', w)).code).toBe(1);
    const out = (await h.call('talk', 'next', '--word', await h.word())).out;
    // Its numbers go on behind those of the one before.
    expect(out).toMatch(/^\[3\]\n\[The site: you are new here/);
  });
});

describe('the account', () => {
  it('is a name and perhaps a journal, is never asked for anything, and keeps its name where it is in use', async () => {
    const h = house();
    let asked = 0;
    const list = accountsOf({ root: h.root, ask: async () => { asked++; return { state: 'signed-in' }; } });
    expect(() => list.addOutside('')).toThrow('needs a name');
    expect(() => list.addOutside('Ada', 'log.jsonl')).toThrow('not a whole path');
    expect(() => list.addOutside('Ada', h.root)).toThrow('is a folder');
    list.addOutside('Ada', join(h.root, 'log.jsonl'));
    expect(() => list.addOutside('ada')).toThrow('has that name');
    expect(list.all({}, true).accounts[1]).toEqual({ id: expect.any(String), name: 'Ada', folder: '', outside: { journal: join(h.root, 'log.jsonl') }, inUse: false, state: 'outside' });
    await later(5);
    expect(asked).toBe(1);
    await h.choose();
    list.rename(readInUse(h.root).id, 'Lovelace');
    expect(readInUse(h.root).outside).toEqual({ name: 'Lovelace', journal: join(h.root, 'log.jsonl') });
    expect(() => list.remove(readInUse(h.root).id, h.now())).toThrow('Switch to another one first');
  });
});

it('the sign, rule by rule', () => {
  const at = { at: 1, out: 3, got: 2, idle: false };
  expect(signed(at, { now: 5, idle: true })).toEqual({ at: 5, out: 3, got: 2, idle: false });
  expect(signed(at, { now: 5, got: 3, idle: true })).toEqual({ at: 5, out: 3, got: 3, idle: true, quiet: 5 });
  expect(signed(at, { now: 5, got: 9 })).toEqual({ at: 5, out: 3, got: 3, idle: false });
  expect([isAway({ ...at, at: 0 }, 0, 599_999), isAway({ ...at, at: 0 }, 0, 600_000), isAway({ ...at, sent: true }, 0, 1)]).toEqual([false, true, true]);
});
