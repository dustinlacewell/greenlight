/** The panel: who a maker is, whose a command is, and what of its output is given out. */
import { mkdirSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { TOKEN_HEADER } from '../shared/director.ts';
import { pages } from '../shared/folders.ts';
import { context, serve } from '../server/http/app.ts';
import { directorDoor } from '../server/http/director.ts';
import type { Door } from '../server/http/guard.ts';
import { atWorkIn } from '../server/at-work/now.ts';
import { briefIn, briefs } from '../server/at-work/brief.ts';
import { jobIn, makerNow, readBeginnings } from '../server/at-work/makers.ts';
import { endOf, outputFile } from '../server/at-work/output.ts';
import { hostFile } from '../server/director/keep.ts';
import { nothingHeld, told } from '../server/director/claude.ts';
import { addStep, stepsIn } from '../server/director/steps-file.ts';
import { tasks } from '../server/director/tasks.ts';
import { changePlans } from '../server/planned/store.ts';
import type { AtWork } from '../shared/director.ts';
import { fixture } from './fixture.ts';

let f: ReturnType<typeof fixture>;
beforeEach(() => { f = fixture(); });
afterEach(() => f.remove());
const BEGAN = new Date(2027, 2, 2, 14, 10, 30).getTime();

it('a brief names one job, or none is known', () => {
  expect(['First `greenlight begin boat-sound harbour/first-boat sound`.', 'greenlight begin boat-sound - x, then greenlight begin boat-sound - x', 'greenlight begin JOB PLACE', 'greenlight begin one - x or greenlight begin two - x', ''].map(jobIn))
    .toEqual(['boat-sound', 'boat-sound', undefined, undefined, undefined]);
});

describe('the panel', () => {
  const start = (id: string, maker: string, asked: string, began = BEGAN) => addStep(f.root, { id, at: '', began, took: 9, beside: true, kind: 'maker', words: '', asked, said: `Async agent launched.\nagentId: ${maker} (internal ID)` });
  const now = (atWork: AtWork[]) => atWorkIn(f.root, stepsIn(f.root)).now({ state: 'working', atWork, asked: [] }, BEGAN + 1000);
  const maker = (id: string): AtWork => ({ id, what: `the work of ${id}`, maker: true });

  it('a maker has the departments it began with; whoever is not surely known is a helper', () => {
    f.put(pages.begun, '# Begun\n\n- 2027-03-01 09:00 | old-job | - | camera\n- 2027-03-02 14:10 | boat-sound | harbour/first-boat | sound motion\n');
    start('t1', 'a1', 'greenlight begin boat-sound harbour/first-boat sound');
    start('t2', 'a2', 'greenlight begin old-job - camera');
    start('t3', 'a3', 'Count the boats.');
    const { makers } = now(['a1', 'a2', 'a3', 'a4'].map(maker));
    expect(makers.map((m) => [m.job, m.departments])).toEqual([['boat-sound', ['sound', 'motion']], [undefined, []], [undefined, []], [undefined, []]]);
    expect(makers[0].since).toBe(BEGAN);
  });
  it('a maker whose start is not known any more is known by its first words', () => {
    const folder = join(f.root, 'home', 'projects', 'p--x', 's-1', 'subagents');
    mkdirSync(folder, { recursive: true });
    const lines = (...all: object[]) => all.map((l) => `${JSON.stringify(l)}\n`).join('');
    const said = (content: unknown) => ({ type: 'user', timestamp: '2027-03-02T10:00:00.000Z', message: { content } });
    writeFileSync(join(folder, 'agent-a1.jsonl'), `${lines({ type: 'mode' }, said('greenlight begin boat-sound - x'), said('greenlight begin other - x'))}{"cut`);
    writeFileSync(join(folder, 'agent-a2.jsonl'), lines(said('Count the boats.')));
    writeFileSync(join(folder, 'agent-a3.jsonl'), lines(said('greenlight begin unknown - x')));
    const began = readBeginnings('- 2027-03-01 09:00 | boat-sound | - | camera\n- 2027-03-02 14:10 | boat-sound | - | sound\n- 2027-03-02 14:10 | other | - | light\n');
    const read = briefs(f.root, () => [join(f.root, 'nowhere'), join(f.root, 'home')]);
    expect(['a1', 'a2', 'a3', 'a4', '../a1'].map((id) => { const m = makerNow(maker(id), undefined, began, read('s-1', id)); return [m.job, m.departments, m.since]; })).toEqual([
      ['boat-sound', ['sound'], Date.parse('2027-03-02T10:00Z')], [undefined, [], Date.parse('2027-03-02T10:00Z')], [undefined, [], Date.parse('2027-03-02T10:00Z')], [undefined, [], undefined], [undefined, [], undefined]]);
    expect([read(undefined, 'a1'), read('s-2', 'a4'), briefIn('{"cut'), briefIn(lines(said([{ type: 'text' }])))]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('a command belongs to the director, to a maker, or it is not known to which', () => {
    addStep(f.root, { id: 'c', at: '', began: BEGAN, beside: true, kind: 'command', words: '', said: 'Command running in background with ID: b1. Output' });
    const command = (id: string, by?: string): AtWork => ({ id, what: id, maker: false, ...(by ? { by } : {}) });
    expect(now([maker('a1'), command('b1'), command('b2', 'a1'), command('b3')]).running.map((r) => [r.whose, r.whoseWords, r.since]))
      .toEqual([['director', 'the director', BEGAN], ['a1', 'the work of a1', undefined], ['', 'a maker', undefined]]);
  });
  it('the hour check stands among the events, and it is said when nobody hands them out', async () => {
    f.put('greenlight.json', JSON.stringify({ director: { hour: 'crew/hour.md' } }));
    expect(now([])).toMatchObject({ planned: [{ id: 'hour', fixed: true }] });
    expect(now([]).plansRest).toBeUndefined();
    await changePlans(f.root, 'add', { title: 'x', words: 'y', when: { every: 'hour', minute: 5 } });
    expect(now([]).plansRest).toContain('not running');
    writeFileSync(hostFile(f.root), JSON.stringify({ pid: process.pid, folder: '', since: '' }));
    expect(now([]).plansRest).toContain('older version');
    writeFileSync(hostFile(f.root), JSON.stringify({ pid: process.pid, folder: '', since: '', plans: true }));
    expect(now([]).plansRest).toBeUndefined();
  });
  it('gives out no output but of a command that runs', () => {
    expect(() => atWorkIn(f.root, stepsIn(f.root)).output({ state: 'working', atWork: [maker('a1')], asked: [] }, 'a1')).toThrow('cannot be read');
  });
});

it('finds the output of a command by its session and its name, and gives its end without keys', () => {
  const folder = join(f.root, 'claude', 'some-folder', 's-1', 'tasks');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'b1.output'), `first line\n\u001b[32msecond\u001b[0m password=abcdefghijk\n`);
  const path = outputFile('s-1', 'b1', f.root)!;
  expect(endOf(path)).toEqual({ text: 'first line\nsecond password=(a code)\n', cut: false });
  expect(endOf(path, 45)).toMatchObject({ cut: true, text: expect.stringMatching(/^\S*second/) });
  for (const [s, id] of [['s-1', 'b2'], ['s-1', '../b1'], ['*', 'b1'], [undefined, 'b1']] as const) expect(outputFile(s, id, f.root)).toBeUndefined();
});

it('what the program tells of its tasks: whose they are, since when, and what a maker does now', () => {
  let now = 100;
  const all = tasks(() => now);
  const list = [{ task_id: 'a1', task_type: 'local_agent', description: 'Paint' }, { task_id: 'b1', task_type: 'local_bash', description: 'Render', parent_task_id: 'a1' }, { task_id: 'w', task_type: 'monitor', description: '', ambient: true }];
  expect(all.are(list)).toEqual([{ id: 'a1', what: 'Paint', maker: true, since: 100 }, { id: 'b1', what: 'Render', maker: false, since: 100, by: 'a1' }]);
  expect(all.does({ task_id: 'a1', description: 'Paint', last_tool_name: 'Read' })?.[0].doing).toBe('Uses Read');
  expect(all.does({ task_id: 'a1', description: 'Paint', last_tool_name: 'Read' })).toBeUndefined();
  expect(all.does({ task_id: 'b1', description: 'x' })).toBeUndefined();
  now = 200;
  expect(all.are(list.slice(0, 1))).toEqual([{ id: 'a1', what: 'Paint', maker: true, since: 100, doing: 'Uses Read' }]);
  const held = nothingHeld();
  told({ type: 'system', subtype: 'background_tasks_changed', tasks: list } as unknown as SDKMessage, held);
  expect(told({ type: 'system', subtype: 'task_progress', task_id: 'a1', description: 'Reading the quay' } as unknown as SDKMessage, held)).toMatchObject([{ is: 'atWork', list: [{ doing: 'Reading the quay' }, {}] }]);
});

it('has its doors behind the lock of the talk', async () => {
  const one = { listen: () => ({ standing: { state: 'resting', atWork: [], asked: [] }, stop() {} }), end() {}, wake() {} };
  const door = directorDoor(f.root, one as never);
  const guard: Door = { port: 0 };
  const server = serve({ ...context(f.root), director: door }, guard);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  guard.port = (server.address() as AddressInfo).port;
  const at = `http://127.0.0.1:${guard.port}`;
  const post = async (what: string, body: object, token = door.token) => {
    const r = await fetch(`${at}/api/director/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: at, [TOKEN_HEADER]: token }, body: JSON.stringify(body) });
    return [r.status, await r.json()] as [number, any];
  };
  const planned = async () => (await (await fetch(`${at}/api/director/at-work`)).json()).planned;
  const event = { title: 'The night', words: 'Look.', when: { every: 'day', at: '09:00' } };
  try {
    expect((await post('plan-add', event, 'x'))[0]).toBe(403);
    expect(await post('plan-add', { ...event, when: { every: 'moon' } })).toEqual([400, { error: 'that is not a time an event can have' }]);
    expect((await post('plan-none', event))[0]).toBe(400);
    expect(await planned()).toEqual([]);
    const { id } = (await post('plan-add', event))[1].planned;
    expect(await planned()).toMatchObject([{ id, title: 'The night', whenWords: 'every day at 09:00' }]);
    expect((await post('plan-pause', { id, paused: true }))[1].planned.paused).toBe(true);
    expect(await post('plan-drop', { id })).toEqual([200, {}]);
    expect(await planned()).toEqual([]);
    expect((await fetch(`${at}/api/director/at-work/output?id=b1`)).status).toBe(400);
  } finally { server.close(); }
});
