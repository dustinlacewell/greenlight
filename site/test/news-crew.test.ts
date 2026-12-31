/** The makers of one director's program: news between steps, the holding of one that sleeps, and what a held one does not stop. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { News, Standing } from '../shared/director.ts';
import { director } from '../server/director/director.ts';
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import type { Heard, Order, Runner } from '../server/director/runner.ts';
import { crewOf, MOST, type Crew, type CrewParts } from '../server/news/crew.ts';
import { newsDisk, stampOf } from '../server/news/disk.ts';
import { hooksOf, patientEnv } from '../server/news/hooks.ts';
import { fixture } from './fixture.ts';

const NOW = Date.parse('2027-03-02T14:00:00');
const BOARD = 'studio/departments/production/open/board.md';
const FEED = 'studio/areas/sea/wave/room/feed.jsonl';

let f: ReturnType<typeof fixture>;
let clock: number;
let ids: number;
beforeEach(() => { f = fixture(); clock = NOW; ids = 0; });
afterEach(() => f.remove());

const write = (rel: string, text: string) => { const path = join(f.root, rel); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
const read = (rel: string) => { try { return readFileSync(join(f.root, rel), 'utf8'); } catch { return ''; } };
/** as `greenlight begin` and `greenlight feed sleep` leave their pages */
function began(job: string, department: string, place = 'sea/wave') {
  write('studio/departments/production/open/begun.md', `${read('studio/departments/production/open/begun.md')}- ${stampOf(clock).slice(0, 16).replace('T', ' ')} | ${job} | ${place} | ${department}\n`);
  write(`cache/greenlight/feed/${job}.json`, JSON.stringify({ follows: place === '-' ? [] : [place], names: [department], told: {} }));
}
function sleep(job: string, waits = '') {
  const marks = JSON.parse(read(`cache/greenlight/feed/${job}.json`)) as object;
  write(`cache/greenlight/feed/${job}.json`, JSON.stringify({ ...marks, asleep: { since: stampOf(clock), place: 'sea/wave', waits } }));
}
const post = (who: string, words: string, more: object = {}) =>
  write(FEED, `${read(FEED)}${JSON.stringify({ id: `${who}-${++ids}`, when: stampOf(clock), who, what: 'post', kind: 'test', words, ...more })}\n`);
const bash = (agent: string, command: string) => ({ agent, calls: [{ tool_name: 'Bash', tool_input: { command } }] });
const work = (agent: string) => bash(agent, 'echo work');

/** `during`: what happens while somebody is held, once each, by the minute of the hold */
function crew(more: Partial<CrewParts> = {}, during: Record<number, () => void> = {}) {
  let looks = 0;
  return crewOf({ disk: newsDisk(f.root), now: () => clock, pause: async (ms) => { clock += ms; during[++looks]?.(); }, look: 1000, gather: 5000, ...more });
}
function joined(c: Crew, agent: string, job: string, department: string) {
  began(job, department);
  c.step(bash(agent, `greenlight begin ${job} sea/wave ${department}`));
}
const end = (agent: string, signal?: AbortSignal) => ({ agent, background: true, signal });

describe('news between steps', () => {
  it('hands each post once, at the next step, and nothing where there is nothing', () => {
    post('bell', 'This stood here before anybody came.');
    const c = crew();
    joined(c, 'a1', 'falls', 'motion');
    expect(c.step(work('a1'))).toBeUndefined();
    post('bell', 'The rope now creaks at the end.');
    expect(c.step(work('a1'))).toContain('"The rope now creaks at the end."');
    expect(c.step(work('a1'))).toBeUndefined();
    expect(JSON.parse(read('cache/greenlight/news/falls.json')).told).toContain('bell-2');
  });
  it('gives nothing to one of no shot and to one it does not know, and holds neither', async () => {
    const c = crew();
    began('tool', 'production', '-');
    post('bell', '@tool @production are you there now?');
    expect(c.step(bash('a9', 'greenlight begin tool - production'))).toBeUndefined();
    sleep('tool');
    expect(await c.ends(end('a9'))).toBeUndefined();
    expect(await c.ends(end('nobody'))).toBeUndefined();
  });
  it('tells a change of the pace once', () => {
    const plan = (used: number) => write('cache/greenlight/allowance.json', JSON.stringify({ at: clock, week: { used, resets: clock + 3.5 * 86400_000 } }));
    plan(48);
    const c = crew();
    joined(c, 'a1', 'falls', 'motion');
    expect(c.step(work('a1'))).toBeUndefined();
    plan(80);
    expect(c.step(work('a1'))).toMatch(/^\[The pace: over, the week is used faster than planned\. The week: 80 % used, .* read only the lines you need\.\]$/);
    expect(c.step(work('a1'))).toBeUndefined();
  });
  const five = (used: number, gone: number) => write('cache/greenlight/allowance.json', JSON.stringify({ at: clock, week: { used: 48, resets: clock + 3.5 * 86400_000 }, five: { used, resets: clock + (5 - gone) * 3600_000 } }));
  it('says to everybody that the five hours go too fast, again after a quarter of an hour, and no more once they do not', () => {
    five(40, 1);
    const c = crew();
    began('tool', 'production', '-');
    expect(c.step(bash('a9', 'greenlight begin tool - production'))).toContain('40 % used, an even pace would be at 20 %');
    expect(c.step(work('nobody'))).toContain('[The pace: over.');
    expect(c.step(work('a9'))).toBeUndefined();
    clock += 16 * 60_000;
    five(45, 1.3);
    expect(c.step(work('a9'))).toContain('45 % used');
    clock += 16 * 60_000;
    five(30, 1.5);
    expect(c.step(work('a9'))).toBeUndefined();
  });
  it('goes with every word to the director, and with its own steps only now and then', () => {
    five(40, 1);
    const c = crew();
    expect(c.toDirector('words')).toContain('not the patron');
    expect(c.toDirector('words')).toContain('40 % used');
    expect(c.toDirector('step')).toBeUndefined();
    clock += 16 * 60_000;
    five(40, 1.3);
    expect(c.toDirector('step')).toContain('40 % used');
    five(20, 1.3);
    expect(c.toDirector('words')).toBeUndefined();
  });
});

describe('a maker that sleeps', () => {
  it('is woken by a call, with all it has not heard, and then sleeps no more', async () => {
    const c = crew({}, { 3: () => post('bell', 'A still that wakes nobody is up.'), 400: () => post('bell', '@motion the beat moved, please look.') });
    joined(c, 'a1', 'falls', 'motion');
    sleep('falls', 'the beat');
    const words = await c.ends(end('a1'));
    expect(clock - NOW).toBeGreaterThan(5 * 60_000);
    expect(words).toContain('"A still that wakes nobody is up."');
    expect(words).toContain('@motion the beat moved, please look.');
    expect(words).toContain('This woke you.');
    expect(await c.ends(end('a1'))).toBeUndefined();
  });
  it('is woken once by calls that come close together', async () => {
    const c = crew({}, { 1: () => post('bell', '@falls one thing to say now.'), 4: () => post('bell', '@falls and a second one too.') });
    joined(c, 'a1', 'falls', 'motion');
    sleep('falls');
    const words = await c.ends(end('a1'));
    expect(words).toContain('one thing');
    expect(words).toContain('a second one');
  });
  it('is not held where it never said it sleeps, or where a turn waits for it', async () => {
    const c = crew();
    joined(c, 'a1', 'falls', 'motion');
    expect(await c.ends(end('a1'))).toBeUndefined();
    sleep('falls');
    expect(await c.ends({ agent: 'a1', background: false })).toBeUndefined();
    expect(clock).toBe(NOW);
    expect(newsDisk(f.root).handed('falls').woke).toBe(NOW);
  });
  it('is let go of after the set time, when put away, when the shot closes, and when stopped', async () => {
    const row = (who: string, stage: string) => `| sea/wave | ${stage} | ${who} | 2027-03-02 14:00 | 60 | a film |\n`;
    const held = async (during: (c: Crew) => Record<number, () => void>, more: Partial<CrewParts> = {}) => {
      const to: { c?: Crew } = {};
      const c = to.c = crew(more, new Proxy({}, { get: (_, look) => during(to.c!)[Number(look)] }));
      joined(c, 'a1', 'falls', 'motion');
      sleep('falls');
      const from = clock;
      expect(await c.ends(end('a1'))).toBeUndefined();
      expect(newsDisk(f.root).handed('falls').woke).toBeGreaterThan(0);
      clock += 1000;
      return (clock - 1000 - from) / 1000;
    };
    expect(await held(() => ({}), { most: 20_000 })).toBe(20);
    write(BOARD, row('falls', 'at work'));
    expect(await held(() => ({ 3: () => write(BOARD, row('falls', 'taken')) }))).toBe(3);
    write(BOARD, row('other', 'at work'));
    expect(await held(() => ({ 4: () => write(BOARD, row('other', 'taken')) }))).toBeGreaterThan(0);
    write(BOARD, '');
    expect(await held((c) => ({ 2: () => c.release('a1') }))).toBe(2);
    const broken = new AbortController();
    broken.abort();
    const c = crew();
    joined(c, 'a2', 'rope', 'sound');
    sleep('rope');
    expect(await c.ends(end('a2', broken.signal))).toBeUndefined();
  });
  it('stands in the list as asleep while it is held', async () => {
    let seen: unknown;
    const to: { c?: Crew } = {};
    const list = [{ id: 'a1', what: 'the fall', maker: true, doing: 'Uses Bash' }];
    const c = to.c = crew({ most: 3000 }, { 1: () => { seen = to.c!.mark(list); } });
    joined(c, 'a1', 'falls', 'motion');
    sleep('falls', 'the camera');
    await c.ends(end('a1'));
    expect(seen).toEqual([{ id: 'a1', what: 'the fall', maker: true, asleep: true, doing: 'Asleep, waits for the camera' }]);
    expect(c.mark(list)).toEqual(list);
  });
});

describe('the hooks', () => {
  const calls: string[] = [];
  let pace: string | undefined;
  const fake: Crew = {
    step: ({ agent }) => { calls.push(agent); return 'news'; }, toDirector: (when) => (when === 'step' ? pace : undefined), mark: (l) => l, release: () => {},
    ends: async ({ background }) => (background ? 'wake up' : undefined),
  };
  const run = (event: 'PostToolBatch' | 'SubagentStop', input: object) => hooksOf(fake)[event]![0].hooks[0]({ hook_event_name: event, ...input } as never, undefined, { signal: new AbortController().signal });

  it('let the program wait longer for a held maker than it is held, unless it was set by hand', () => {
    expect(+patientEnv({}).CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS!).toBeGreaterThan(MOST);
    expect(patientEnv({ CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS: '5' }).CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS).toBe('5');
  });

  it('tell the director only the pace, hand a maker its news, and wake one with it', async () => {
    expect(await run('PostToolBatch', { tool_calls: [] })).toEqual({});
    pace = 'slower';
    expect(await run('PostToolBatch', { tool_calls: [] })).toEqual({ hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: 'slower' } });
    expect(calls).toEqual([]);
    expect(await run('PostToolBatch', { agent_id: 'a1', tool_calls: [] })).toEqual({ hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: 'news' } });
    expect(await run('SubagentStop', { agent_id: 'a1', background_tasks: [] })).toEqual({});
    expect(await run('SubagentStop', { agent_id: 'a1', background_tasks: [{ id: 'a1' }] })).toEqual({ decision: 'block', reason: 'wake up' });
  });
});

describe('the director beside a sleeper', () => {
  it('is at rest and free to leave, lets it go when stopped, and does not call it at work after a cut', async () => {
    let order: Order | undefined;
    let hear: (h: Heard) => void = () => {};
    const stopped: string[] = [];
    const sent: string[] = [];
    const runner: Runner = async (o, h) => {
      order = o; hear = h;
      return { send(words) { sent.push(words); }, async stop() {}, async stopOne(id) { stopped.push(id); }, async use() {}, async letGo() {}, async size() { return undefined; }, compact() {}, end() {} };
    };
    const released: (string | undefined)[] = [];
    let asleep = false;
    let tell = () => {};
    const one = director({
      root: f.root, runner, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '',
      crew: ({ changed }) => { tell = changed; return { step: () => undefined, toDirector: () => ' over the pace', ends: async () => undefined, mark: (l) => l.map((t) => (asleep ? { ...t, asleep: true } : t)), release: (a) => { released.push(a); } }; },
    });
    let standing!: Standing;
    standing = one.listen((news: News) => { if (news.standing) standing = news.standing; }).standing;
    one.say('Go', { id: 'm-000000000001' });
    await vi.waitFor(() => expect(order?.crew).toBeDefined());
    await vi.waitFor(() => expect(sent[0]).toMatch(/Go[^]*\n\n over the pace$/));
    hear({ is: 'atWork', list: [{ id: 'a1', what: 'the fall', maker: true }] });
    hear({ is: 'rests' });
    expect(one.idle()).toBe(false);
    expect(keptIn(f.root).read().makers).toEqual(['the fall']);
    asleep = true;
    tell();
    expect(standing.atWork[0]).toMatchObject({ asleep: true });
    expect(one.idle()).toBe(true);
    expect(keptIn(f.root).read().makers).toEqual([]);
    await one.stopOne('a1');
    expect([released.includes('a1'), stopped]).toEqual([true, ['a1']]);
    released.length = 0;
    one.end();
    expect(released).toEqual([undefined]);
  });
});
