/** The steps of the director: what is told and kept of each, in which box it stands, and what of it nobody may read. */
import { appendFileSync, readFileSync } from 'node:fs';
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { News } from '../shared/director.ts';
import { boxes, joined, lasted, summed, type Step, type StepWhole } from '../shared/steps.ts';
import { nothingHeld, told } from '../server/director/claude.ts';
import { director } from '../server/director/director.ts';
import { ownFile } from '../server/base/own-file.ts';
import { DIR } from '../shared/folders.ts';
import { keptIn, talkFile, talkIn } from '../server/director/keep.ts';
import type { Heard } from '../server/director/runner.ts';
import { addStep, stepsIn, stepsOf, tidied, tidySteps } from '../server/director/steps-file.ts';
import { cutEnd, cutMiddle } from '../server/director/steps.ts';
import { fixture } from './fixture.ts';

const step = (id: string, more: Partial<StepWhole> = {}): StepWhole => ({ id, at: '2027-03-02 14:05', began: 1000, kind: 'command', words: 'Runs a command', ...more });
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); });

describe('a box', () => {
  it('holds the steps under one message, and a changed step stays in its place', () => {
    const all = joined([step('a', { after: 'm1' }), step('b', { after: 'm1' })], [step('a', { after: 'm1', took: 5 }), step('c', { after: 'm2' })]);
    expect([...boxes(all)].map(([after, steps]) => [after, steps.map((s) => s.id)])).toEqual([['m1', ['a', 'b']], ['m2', ['c']]]);
    expect(all[0].took).toBe(5);
  });
  it('is summed up in a line', () => {
    const many = [...Array.from({ length: 9 }, (_, i) => step(`c${i}`, { took: 10 })), ...Array.from({ length: 4 }, (_, i) => step(`r${i}`, { kind: 'read', began: 180_000, took: 1000 })), step('m', { kind: 'maker', beside: true })];
    expect(summed(many, 9_000_000)).toBe('14 steps in 3 min: 9 commands, 4 files read, 1 agent');
    expect([summed([]), summed([step('a', { took: 4000 })]), summed([step('a')], 21_000), summed([step('a', { kind: 'other', took: 1 }), step('b', { kind: 'other', took: 1 })])]).toEqual(['', '1 command in 4 s', '1 command in 20 s', '2 steps in 1 s']);
    expect([59_400, 60_000, 3_600_000, 3_900_000].map(lasted)).toEqual(['59 s', '1 min', '1 h', '1 h 5 min']);
  });
  it('comes with the messages it stands under', () => {
    const all = [step('early'), step('a', { after: 'm1' }), step('b', { after: 'm2' })];
    expect([stepsOf(all, [{ id: 'm1' }], true), stepsOf(all, [{ id: 'm2' }], false)].map((l) => l.map((s) => s.id))).toEqual([['early', 'a'], ['b']]);
  });
});

describe('what the program sends', () => {
  const result = (more: object, message: object = {}) => ({ type: 'user', parent_tool_use_id: null, message: { content: [{ type: 'tool_result', tool_use_id: 't1', ...more }] }, ...message }) as unknown as SDKMessage;
  it('is the end of a step, with its text, and pictures by name', () => {
    expect(told(result({ content: 'done' }), nothingHeld())).toEqual([{ is: 'did', id: 't1', wrong: false, text: 'done' }]);
    expect(told(result({ is_error: true, content: [{ type: 'text', text: 'no' }, { type: 'image', source: {} }] }), nothingHeld())).toEqual([{ is: 'did', id: 't1', wrong: true, text: 'no\n(a picture)' }]);
    expect(told(result({ content: 'x' }, { parent_tool_use_id: 't0' }), nothingHeld())).toEqual([]);
  });
  it('goes on in the background, and has its end once', () => {
    const held = nothingHeld();
    const end = { type: 'system', subtype: 'task_notification', tool_use_id: 't1', status: 'failed', summary: 'It broke.' } as unknown as SDKMessage;
    expect(told(end, held)).toEqual([]);
    for (const tool_use_result of [{ backgroundTaskId: 'b1' }, { status: 'async_launched' }]) {
      expect(told(result({ content: 'running' }, { tool_use_result }), held)).toMatchObject([{ is: 'did', id: 't1', beside: true }]);
      expect([told(end, held), told(end, held)]).toEqual([[{ is: 'did', id: 't1', wrong: true, text: 'It broke.' }], []]);
    }
  });
});

describe('the director', () => {
  async function open() {
    let hear!: (h: Heard) => void;
    let now = 1_000_000;
    const news: News[] = [];
    const one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '', now: () => new Date(now),
      runner: async (_, h) => { hear = h; return { send() {}, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, async size() { return undefined; }, compact() {}, end() {} }; } });
    ends.push(one.end);
    one.listen((n) => news.push(n));
    one.say('Go', { id: 'm-000000000001' });
    await vi.waitFor(() => expect(hear).toBeDefined());
    const does = (id: string, input: Record<string, unknown> = {}, tool = 'Bash') => hear({ is: 'does', id, tool, input });
    return { one, hear: (h: Heard) => hear(h), does, later: (ms: number) => { now += ms; }, told: () => news.flatMap((n) => n.steps ?? []), kept: () => stepsIn(f.root) };
  }
  it('puts steps under the last message, and a word that is not shown ends no box', async () => {
    const { one, hear, does, later, told: all, kept } = await open();
    does('t1', { command: 'ls quay', description: 'List the quay' });
    later(1500);
    hear({ is: 'did', id: 't1', wrong: false, text: 'gull.png' });
    hear({ is: 'says', words: '[quiet]' });
    does('t2', { file_path: `${f.root}/a.md` }, 'Read');
    hear({ is: 'says', words: 'The quay is empty.' });
    does('t3');
    const said = one.read().at(-1)!.id;
    expect(kept().all().map((s) => [s.id, s.after, s.kind])).toEqual([['t1', 'm-000000000001', 'command'], ['t2', 'm-000000000001', 'read'], ['t3', said, 'command']]);
    expect(all().filter((s) => s.id === 't1')).toEqual([expect.not.objectContaining({ took: expect.anything() }), expect.objectContaining({ took: 1500, words: 'Running: List the quay' })]);
    expect(JSON.stringify(all())).not.toMatch(/ls quay|gull\.png/);
    expect(kept().whole('t1')).toMatchObject({ asked: 'ls quay', said: 'gull.png', took: 1500 });
  });
  it('closes what has no end when the turn is over, and what goes on beside it at its own end', async () => {
    const { hear, does, later, kept } = await open();
    does('t1');
    does('t2', { prompt: 'Paint the quay.' }, 'Agent');
    hear({ is: 'did', id: 't2', wrong: false, text: 'It runs.', beside: true });
    later(2000);
    hear({ is: 'rests' });
    expect(kept().all().map((s) => [s.took, s.beside])).toEqual([[2000, undefined], [undefined, true]]);
    later(3000);
    hear({ is: 'did', id: 't2', wrong: false, text: 'Painted.' });
    expect(kept().whole('t2')).toMatchObject({ kind: 'maker', beside: true, took: 5000, asked: 'Paint the quay.', said: 'It runs.\n\nPainted.' });
  });
  it('keeps and tells no key, and shows signs that hide', async () => {
    const { hear, does, told: all } = await open();
    const key = `ghp_${'k3'.repeat(18)}`;
    does('t1', { command: `MY_TOKEN=${key} push https://me:swordfish9@example.com\u202e`, description: `with ${key}` });
    hear({ is: 'did', id: 't1', wrong: false, text: `{\\"api_key\\": \\"lantern-lantern\\"}\nDB_PASSWORD=lantern-lantern\n${'x'.repeat(4000)}${key}${'x'.repeat(9000)}` });
    const everything = readFileSync(ownFile(f.root, DIR.cache, 'steps.jsonl'), 'utf8') + JSON.stringify(all());
    expect(everything).not.toMatch(/ghp_|k3k3|swordfish|lantern|\u202e/);
    expect(everything).toContain('u{202e}');
  });
});

describe('what is kept', () => {
  it('is cut in the middle or at the end, and says how much is gone', () => {
    const long = `begin${'x'.repeat(50_000)}end`;
    expect(cutMiddle(long, 8000)).toMatch(/^begin[\s\S]*\n\(42,\d{3} signs left out\)\n[\s\S]*end$/);
    expect([cutMiddle(long, 8000).length <= 8000, cutEnd(long, 20_000).length <= 20_000, cutMiddle('short'), cutEnd('short')]).toEqual([true, true, 'short', 'short']);
    expect(cutEnd(long)).toMatch(/signs left out\)$/);
  });
  it('is the newest steps, each once, and what a program that is gone left open is closed', () => {
    const text = [step('a', { took: 1 }), step('b'), step('b', { took: 7 }), step('c', { began: 2000 }), step('d', { began: 5000, took: 100 })].map((s) => JSON.stringify(s)).join('\n');
    expect(tidied(`${text}\n{"id":"half`, 3).map((s) => [s.id, s.took])).toEqual([['b', 7], ['c', 3100], ['d', 100]]);
  });
  it('is read on from where the last look ended, over half a line and a cut', () => {
    const read = stepsIn(f.root);
    expect([read.all(), read.whole('a')]).toEqual([[], undefined]);
    addStep(f.root, step('a', { asked: 'Straße ☀', took: 1 }));
    expect(read.all().map((s) => s.id)).toEqual(['a']);
    const line = JSON.stringify(step('b', { asked: 'the quay' }));
    appendFileSync(ownFile(f.root, DIR.cache, 'steps.jsonl'), line.slice(0, 20));
    expect(read.all()).toHaveLength(1);
    appendFileSync(ownFile(f.root, DIR.cache, 'steps.jsonl'), `${line.slice(20)}\n`);
    expect([read.whole('b')?.asked, read.whole('a')?.asked, 'asked' in read.all()[1]]).toEqual(['the quay', 'Straße ☀', false]);
    tidySteps(f.root);
    expect([read.all().map((s: Step) => s.took), read.whole('b')?.asked]).toEqual([[1, 1], 'the quay']);
  });
});
