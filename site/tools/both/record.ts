import { jsonOf } from '../../../core/formats/json.ts';
import { read } from '../../../core/store/files.ts';
import type { Runs } from './runs.ts';

const line = (e: unknown): string => `${JSON.stringify(e)}\n`;
const said = (type: string, at: string, content: unknown, more: object = {}): string => line({ type, timestamp: at, message: { content }, ...more });
const use = (name: string, id: string, input: object) => ({ type: 'tool_use', name, id, input });
const started = (id: string, maker: string) => ({ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: `Launched.\nagentId: ${maker}` }] });
const text = (words: string) => ({ type: 'text', text: words });

const runs: Runs = (p) => {
  const settings = jsonOf(read(p.config)) as object;
  const named = (...talks: string[]): Record<string, string> => ({ 'greenlight.json': JSON.stringify({ ...settings, talks }) });
  const report = '<agent-message from="bbb">\n[Subagent hand-back] x\nThe report follows:\n  Done, größer. Mail me at someone@example.org, key_abcdefghijklmnop\n    indented\n</agent-message>';
  const one = [
    said('assistant', '2027-01-01T10:00:00.123Z', [use('Agent', 't1', { description: 'The rope: tighter, größer!', model: 'large', prompt: 'harbour/first-boat sound sound light C:\\Users\\somebody\\x and /home/somebody/y' })]),
    said('assistant', '2027-01-01T10:00:00Z', [use('Task', 't2', { description: 'The rope: tighter, größer!', prompt: 'lighthouse/lamp-room/room 0123456789012345678901234567890123456789' })]),
    said('user', '2027-01-01T10:01:00Z', [started('t1', 'aaa')]),
    said('user', '2027-01-01T10:01:00Z', [started('t2', 'bbb')]),
    'half a line\r\n',
    said('assistant', '2027-01-01T11:00:00Z', [use('SendMessage', 't3', { to: 'bbb', message: '  once more\n\n' })]),
    said('user', '2027-01-01T11:30:00Z', report),
    said('user', '2027-01-01T11:31:00Z', report),
    said('user', '2027-01-01T11:32:00Z', 'aside', { isSidechain: true }),
    said('user', '2027-01-01T11:33:00Z', [text('<agent-message from="zzz">nobody</agent-message>')]),
  ].join('').replaceAll('\n', '\r\n');
  const two = [
    said('assistant', '2026-12-31T23:30:00+01:00', [use('Agent', 'u1', { prompt: 'no title, motion' })]),
    said('user', '2026-12-31T23:31:00+01:00', [started('u1', 'ccc')]),
    '{"type": "user", "mess',
  ].join('');
  return [
    { typed: ['record'] }, // the sessions this production names itself
    { typed: ['record'], before: { 'greenlight.json': JSON.stringify({ ...settings, talks: [] }) } },
    { typed: ['record'], before: { ...named('talks/one.jsonl', 'talks/two.jsonl'), 'talks/one.jsonl': one, 'talks/two.jsonl': two } },
    { typed: ['record'] },
    { typed: ['record'], before: { 'talks/two.jsonl': '' } },
    { typed: ['record'], before: named('talks/one.jsonl', 'talks/none.jsonl') },
    { typed: ['record', 'more'] },
  ];
};
export default runs;
