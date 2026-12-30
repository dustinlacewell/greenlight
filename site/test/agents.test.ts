/** The window of the agents: what is read out of the record that Claude Code keeps of one, and what the page says of it. */
import { appendFileSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AgentItem } from '../shared/agent.ts';
import type { Maker } from '../shared/at-work.ts';
import { agentsIn } from '../server/at-work/agents.ts';
import { pictureOf } from '../server/at-work/pictures.ts';
import { picturesOf } from '../src/talk/steps/parts.ts';
import { keepNewest, nothingRead, readLine } from '../server/at-work/record.ts';
import { factsOf, modelWords, talkOf } from '../src/talk/agents/words.ts';
import { fixture } from './fixture.ts';

const at = (second: number) => new Date(Date.UTC(2027, 2, 2, 10, 0, second)).toISOString();
const answers = (second: number, ...content: object[]) => ({ type: 'assistant', uuid: `u${second}`, timestamp: at(second), message: { model: 'claude-tern-3-1', content, usage: { input_tokens: 2, cache_creation_input_tokens: 998, cache_read_input_tokens: 9000 } } });
const uses = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input });
const back = (second: number, id: string, content: unknown, more: object = {}) => ({ type: 'user', timestamp: at(second), message: { content: [{ type: 'tool_result', tool_use_id: id, content }] }, ...more });
const read = (...lines: object[]) => { const it = nothingRead(); for (const l of lines) readLine(it, JSON.stringify(l), 'C:/film'); return it; };
const seen = (items: AgentItem[]) => items.map((i) => (i.is === 'step' ? `${i.step.kind}: ${i.step.words}` : `${i.is}: ${i.text}`));

describe('the record of an agent', () => {
  it('is its steps, its words, what the director wrote to it, and its report, in order', () => {
    const it = read(
      { type: 'user', timestamp: at(0), message: { content: 'Count the boats.' } },
      answers(1, { type: 'thinking', thinking: 'hm' }, { type: 'text', text: 'I look first.' }, uses('t1', 'Read', { file_path: 'C:/film/studio/boats.md' })),
      back(3, 't1', [{ type: 'text', text: 'seven' }, { type: 'image' }]),
      { type: 'attachment', uuid: 'a', timestamp: at(4), attachment: { type: 'queued_command', prompt: 'The gulls too.', origin: { kind: 'coordinator' } } },
      { type: 'attachment', uuid: 'b', timestamp: at(4), attachment: { type: 'queued_command', prompt: 'told to somebody else', origin: { kind: 'unclassified' } } },
      { type: 'user', isCompactSummary: true, timestamp: at(4), message: { content: 'all that was before' } },
      answers(5, uses('t2', 'SubagentHandback', { message: 'Seven boats.' })),
    );
    expect(seen(it.items)).toEqual(['said: I look first.', 'read: Reading studio/boats.md', 'told: The gulls too.', 'report: Seven boats.']);
    expect(it.steps.get('t1')).toMatchObject({ took: 2000, said: 'seven\n(a picture)' });
    expect([it.model, it.memory]).toEqual(['claude-tern-3-1', 10_000]);
  });
  it('a command without a word for it is named by its first line that does something', () => {
    const words = (command: string) => seen(read(answers(1, uses('t', 'Bash', { command }))).items)[0];
    expect(words('cd /p/film && ls boats')).toBe('command: Running: ls boats');
    expect(words('cd /p/film\n# all of them\ncat a b')).toBe('command: Running: cat a b');
    expect(words("python - <<'E'\nprint(1)\nE")).toBe('command: Running: python script');
    expect(words("cat > gulls.md <<'E'\nGulls\nE")).toBe('command: Running: cat > gulls.md');
  });
  it('a step that failed or went on in the background says so, and no key leaves', () => {
    const it = read(answers(1, uses('t1', 'Bash', { command: 'curl -H "Authorization: Bearer abcdefghijklmnopqrstuvwx"' }), uses('t2', 'Bash', { command: 'x' })),
      { type: 'user', timestamp: at(2), message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'no' }] } }, back(2, 't2', 'started', { toolUseResult: { backgroundTaskId: 'b1' } }));
    expect(it.steps.get('t1')).toMatchObject({ wrong: true, said: 'no' });
    expect(it.steps.get('t2')?.beside).toBe(true);
    expect(JSON.stringify([it.items, ...it.steps.values()])).not.toContain('abcdefghijklmnop');
  });
  it('a line that is cut changes nothing, and only the newest stay', () => {
    const it = read(answers(1, uses('t1', 'Read', {}), uses('t2', 'Read', {}), uses('t3', 'Read', {})));
    readLine(it, '{"type":"assistant","cut', '');
    readLine(it, 'null', '');
    expect([keepNewest(it, 3), keepNewest(it, 2), it.items.length, [...it.steps.keys()]]).toEqual([false, true, 2, ['t2', 't3']]);
  });
});

describe('a picture that a step brought back', () => {
  const picture = (word: string, type = 'image/png') => ({ type: 'image', source: { type: 'base64', media_type: type, data: Buffer.from(word).toString('base64') } });
  let f: ReturnType<typeof fixture>;
  beforeEach(() => { f = fixture(); });
  afterEach(() => f.remove());
  it('is found in the record by its step and its number, wherever the pieces are cut', async () => {
    const path = join(f.root, 'talk.jsonl');
    const lines = [back(1, 't1', [picture('a gull'), picture('a boat')]), back(2, 't2', 'words'), back(3, 't3', [picture('<svg>', 'image/svg+xml')]), { type: 'user', note: 'about "tool_use_id":"t1"', timestamp: at(4) }];
    writeFileSync(path, lines.map((l) => `${JSON.stringify(l)}\n`).join(''));
    for (const chunk of [7, 64, 1000]) {
      expect([(await pictureOf(path, 't1', 0, chunk))?.data.toString(), (await pictureOf(path, 't1', 1, chunk))?.data.toString()]).toEqual(['a gull', 'a boat']);
      for (const [step, n] of [['t1', 2], ['t2', 0], ['t3', 0], ['t4', 0]] as const) expect(await pictureOf(path, step, n, chunk)).toBeUndefined();
    }
  });
  it('is shown in place of the line that stands for it, and the words beside it stay', () => {
    const step = { id: 't', at: '', began: 0, kind: 'read' as const, words: '', said: 'seven\n(a picture)' };
    expect(picturesOf(step)).toMatchObject({ pictures: 1, step: { said: 'seven' } });
    expect(picturesOf({ ...step, said: undefined }).pictures).toBe(0);
    expect(picturesOf({ ...step, kind: 'command' })).toMatchObject({ pictures: 0, step: { said: step.said } });
  });
});

describe('the agents of this talk', () => {
  let f: ReturnType<typeof fixture>;
  beforeEach(() => { f = fixture(); });
  afterEach(() => f.remove());
  const was = (id: string, what: string): Maker => ({ id, what, departments: [] });

  it('stand with those at work first, then those lately done; each grows as it is written', () => {
    const home = join(f.root, 'home');
    const folder = join(home, 'projects', 'p--x', 's-1', 'subagents');
    mkdirSync(folder, { recursive: true });
    const now = Date.UTC(2027, 2, 2, 12);
    const lay = (id: string, hoursAgo: number, ...lines: object[]) => {
      const path = join(folder, `agent-${id}.jsonl`);
      writeFileSync(path, lines.map((l) => `${JSON.stringify(l)}\n`).join(''));
      writeFileSync(join(folder, `agent-${id}.meta.json`), JSON.stringify({ description: `the work of ${id}` }));
      utimesSync(path, new Date(now - hoursAgo * 3_600_000), new Date(now - hoursAgo * 3_600_000));
      return path;
    };
    lay('old', 30); lay('b', 2); lay('c', 1);
    const path = lay('a', 0, answers(1, uses('t1', 'Read', { file_path: 'x.md' })));
    const agents = agentsIn({ root: f.root, session: () => 's-1', brief: () => 'Count the boats.', folders: () => [home] });
    const known = { makers: [was('a', 'at work')], was };
    expect(agents.list(known, now).map((a) => [a.id, a.what, a.ended !== undefined])).toEqual([['a', 'at work', false], ['c', 'the work of c', true], ['b', 'the work of b', true]]);
    expect(agents.page(known, 'a')).toMatchObject({ brief: 'Count the boats.', cut: false, items: [{ step: { id: 't1' } }] });
    const next = JSON.stringify(back(2, 't1', 'read'));
    appendFileSync(path, next.slice(0, 20));
    expect(agents.step('a', 't1')?.took).toBeUndefined();
    appendFileSync(path, `${next.slice(20)}\n`);
    expect(agents.step('a', 't1')).toMatchObject({ took: 1000, said: 'read' });
    for (const id of ['nobody', '../a', '*']) expect(() => agents.page(known, id)).toThrow('nothing is kept');
  });
});

describe('the window', () => {
  it('says who it is, how long, on which model and how full its memory is', () => {
    expect(['claude-opus-5-6', 'claude-tern-3', 'claude-tern-3-20270101', 'other'].map(modelWords)).toEqual(['Opus 5.6', 'Tern 3', 'Tern 3', 'other']);
    const agent = { id: 'a', what: '', departments: ['sound', 'motion'], since: 60_000 };
    expect(factsOf({ agent, model: 'claude-tern-3-1', memory: 84_300 }, { sound: 'Audio' }, 48 * 60_000)).toEqual(['Audio, Motion', 'Working for 47 min', 'Tern 3.1', '84k tokens']);
    expect(factsOf({ agent }, {}, 60_010)[1]).toBe('Just started');
  });
  it('reads like the talk with the director: the brief first, their words on their side, steps that follow one another in one box', () => {
    const step = (id: string): AgentItem => ({ is: 'step', step: { id, at: '', began: 0, kind: 'read', words: '' } });
    const says = (is: 'said' | 'told' | 'report', id: string): AgentItem => ({ is, id, at: 5, text: id });
    const agent = { id: 'a', what: '', departments: [], since: 1 };
    const talk = talkOf({ agent, brief: 'Count the boats.', cut: true, items: [step('1'), step('2'), says('said', 's'), says('told', 't'), step('3'), says('said', 'u'), says('report', 'r')] });
    expect(talk.map((b) => (b.is === 'words' ? `${b.mine ? 'director' : 'agent'}: ${b.text}${b.goesOn ? ' (goes on)' : ''}${b.ends ? ' (ends)' : ''}` : b.is === 'steps' ? b.steps.length : b.is)))
      .toEqual(['director: Count the boats. (ends)', 'cut', 2, 'agent: s (ends)', 'director: t (ends)', 1, 'agent: u', 'agent: r (goes on) (ends)']);
    expect(talkOf({ agent, brief: '', cut: false, items: [] })).toEqual([]);
  });
});
