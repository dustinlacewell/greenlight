/** A director from outside, played through the true commands and files: it is chosen as an account, hears all, says what it has, and may fall at any moment. */
import { appendFileSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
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
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import { outsideRunner } from '../server/director/outside.ts';
import type { Heard, Order, Runner } from '../server/director/runner.ts';
import { wasAsked } from '../server/write/outside.ts';
import { stepsIn } from '../server/director/steps-file.ts';
import { atWorkIn } from '../server/at-work/now.ts';
import { jobIn, jobOf, unnamed } from '../server/director/makers-outside.ts';
import { stepsOf } from '../server/director/steps-file.ts';
import { pages } from '../shared/folders.ts';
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

/** `patience`: so long, in true ms, a change waits for the one who leaves. */
function house(at = { now: Date.now() }, patience = 40) {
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
      moves: { ask: async () => ({ state: 'signed-in' }), carry: async (session, _, to) => { carried.push(`${session} ${to}`); }, calm: 0, look: 5, patience },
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

  it('ends without a word where it began before the last words', async () => {
    const h = house();
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    h.one.say('Go', { id: id(1) });
    await h.call('talk', 'next', '--word', w, '--got', '1');
    h.begins('a', 'sleep 9');
    await soon(() => expect(h.steps()).toHaveLength(1));
    h.at.now += 1000;
    await h.call('talk', 'say', '--word', w, '--got', '2', '--last', 'Done.');
    await soon(() => expect(nowWords(h.now())).toBe('Ready'));
    h.at.now += 1000;
    h.ends('a');
    await later();
    expect(nowWords(h.now())).toBe('Ready');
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

it('can be given its journal while it directs', async () => {
  const h = house();
  h.list.addOutside('Ada');
  await h.choose();
  h.begins('a', 'one');
  await later();
  expect(h.steps()).toEqual([]);
  h.list.change(readInUse(h.root).id, { name: 'Ada', journal: h.noted });
  await later();
  h.begins('b', 'two');
  await soon(() => expect(h.steps()).toEqual(['Running: two ...']));
});

describe('its makers', () => {
  const BEGUN = '- 2027-03-02 14:10 | crane-wind | harbour/first-boat | motion sound\n- 2027-03-02 14:10 | wind | - | sound\n';
  async function atWork() {
    const h = house();
    h.put(pages.begun, BEGUN);
    await h.choose();
    const w = await h.word();
    await h.call('talk', 'next', '--word', w);
    await h.call('talk', 'next', '--word', w, '--got', '1', '--wait', '0');
    await soon(() => expect(h.now().state).toBe('resting'));
    h.at.now += 1000;
    const panel = atWorkIn(h.root, stepsIn(h.root));
    const row = () => panel.now(h.now(), h.at.now).makers.map((m) => [m.id, m.departments, m.did]);
    const talks = () => stepsOf(stepsIn(h.root).all(), h.one.read(), true).map((s) => s.words);
    return { ...h, w, panel, row, talks };
  }

  it('are known by the job in their commands', () => {
    expect(['greenlight begin crane-wind harbour/first-boat motion', 'GREENLIGHT_ME=crane-wind greenlight board', "$env:GREENLIGHT_ME = 'crane-wind'; python a.py", 'export GREENLIGHT_ME="crane-wind" && ls',
      'GREENLIGHT_ME=other greenlight begin crane-wind - motion', 'GREENLIGHT_ME=director greenlight board', 'greenlight begin JOB PLACE', 'greenlight board', 'echo $GREENLIGHT_ME'].map(jobOf))
      .toEqual([...Array(5).fill('crane-wind'), ...Array(4).fill(undefined)]);
    expect(['GREENLIGHT_ME=a ls -l', "$env:GREENLIGHT_ME = 'a'; ls -l", 'export GREENLIGHT_ME=a && ls -l', 'ls -l'].map(unnamed)).toEqual(Array(4).fill('ls -l'));
  });

  it('stand in the panel with what they did last, apart from its own steps', async () => {
    const h = await atWork();
    h.begins('a', 'greenlight begin crane-wind harbour/first-boat motion');
    await soon(() => expect(h.row()).toEqual([['crane-wind', ['motion', 'sound'], 'Running greenlight begin crane-wind']]));
    h.ends('a');
    h.begins('b', 'GREENLIGHT_ME=crane-wind python render.py');
    await soon(() => expect(h.row()[0][2]).toBe('Running: python render.py'));
    // The director itself rests meanwhile, and the page says for whom it waits.
    expect([h.now().state, nowWords(h.now()), h.talks()]).toEqual(['resting', 'Waiting for 1 agent', []]);
    await soon(() => expect(JSON.parse(readFileSync(join(h.root, 'cache/greenlight/director/outside/read.json'), 'utf8')).makers).toBe(1));
    h.begins('c', 'git log');
    await soon(() => expect(h.talks()).toEqual(['Running: git log']));
    const page = h.panel.agent(h.now(), 'crane-wind');
    expect([page.agent.what, page.agent.job, page.agent.ended, page.items.map((i) => i.is === 'step' && i.step.words)])
      .toEqual(['Crane wind', 'crane-wind', undefined, ['Running greenlight begin crane-wind', 'Running: python render.py']]);
    expect([h.panel.stepOf('crane-wind', 'j-b')?.asked]).toEqual(['GREENLIGHT_ME=crane-wind python render.py']);
    expect(() => h.panel.stepOf('crane-wind', 'j-c')).toThrow('nothing is kept');
  });

  it('are known by the places of their name where a call bears none', async () => {
    const both = ['crane-wind', 'wind'];
    expect(['P:/a/cache/crane-wind/still.png', 'cache\\_wind\\0001.png', 'cat cache/crane-wind/a.md cache/crane-wind/b.md', 'python wind.py', 'cat cache/wind/a cache/crane-wind/a', 'cat cache/winds/a', 'git log'].map((words) => jobIn(words, both)))
      .toEqual(['crane-wind', 'wind', 'crane-wind', 'wind', undefined, undefined, undefined]);
    const h = await atWork();
    h.begins('a', 'cache/crane-wind/still.png', 'read_file');
    await soon(() => expect(h.steps()).toHaveLength(1));
    expect(h.row()).toEqual([]);
    h.begins('b', 'greenlight begin crane-wind harbour/first-boat motion');
    h.begins('c', 'cache/crane-wind/still.png', 'read_file');
    h.begins('d', 'GREENLIGHT_ME=director cat cache/crane-wind/notes.md');
    await soon(() => expect(h.panel.agent(h.now(), 'crane-wind').items).toHaveLength(2));
    await soon(() => expect(h.talks()).toHaveLength(2));
    expect(h.row()[0][2]).toContain('still.png');
  });

  it('are gone when they hand in, sleep or fall silent, and come back with their next command', async () => {
    const h = await atWork();
    const many = (n: number) => soon(() => { h.at.now += 2000; expect(h.row()).toHaveLength(n); });
    const handIn = (job: string) => {
      const path = `${pages.handIns}/2027-03-02-141500-${job}.json`;
      h.put(path, JSON.stringify({ job }));
      utimesSync(join(h.root, path), h.at.now / 1000 + 1, h.at.now / 1000 + 1);
    };
    h.begins('a', 'GREENLIGHT_ME=wind ls');
    await soon(() => expect(h.row()).toHaveLength(1));
    // The hand-in of a job whose name ends the same.
    handIn('crane-wind');
    h.at.now += 3000;
    await later();
    expect(h.row()).toHaveLength(1);
    handIn('wind');
    await many(0);
    expect(h.panel.agents(h.now(), h.at.now).map((a) => [a.id, a.ended !== undefined])).toEqual([['wind', true]]);
    h.at.now += 60_000;
    h.begins('b', 'GREENLIGHT_ME=wind ls');
    await many(1);
    h.put('cache/greenlight/feed/wind.json', JSON.stringify({ asleep: { since: new Date(h.at.now + 1000).toISOString(), waits: 'a word' } }));
    await many(0);
    h.at.now += 60_000;
    h.begins('c', 'GREENLIGHT_ME=wind ls');
    await many(1);
    h.at.now += 15 * 60_000;
    await many(0);
  });

  it('are known again when the site starts anew', async () => {
    const h = await atWork();
    h.begins('a', 'GREENLIGHT_ME=crane-wind ls');
    await soon(() => expect(h.row()).toHaveLength(1));
    h.one.end();
    const { one } = h.open();
    one.wake();
    await soon(() => expect(h.now().atWork.map((t) => t.job)).toEqual(['crane-wind']));
    expect(stepsIn(h.root).all()).toHaveLength(1);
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
    const h = house(undefined, 1500);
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
    const { id } = readInUse(h.root);
    list.change(id, { name: 'Lovelace' });
    expect(readInUse(h.root).outside).toEqual({ name: 'Lovelace', journal: join(h.root, 'log.jsonl') });
    expect(() => list.change(id, { name: 'Lovelace', journal: 'log.jsonl' })).toThrow('not a whole path');
    list.change(id, { name: 'Lovelace', journal: join(h.root, 'other.jsonl') });
    expect([readInUse(h.root).outside?.journal, list.one(id).outside]).toEqual([join(h.root, 'other.jsonl'), { journal: join(h.root, 'other.jsonl') }]);
    list.change(id, { name: 'Lovelace', journal: '' });
    expect([readInUse(h.root).outside, list.one(id).outside]).toEqual([{ name: 'Lovelace' }, {}]);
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
