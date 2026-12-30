import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const line = (type: string, at: string, content: unknown): string => `${JSON.stringify({ type, timestamp: at, message: { content } })}\n`;
const agent = (id: string): unknown[] => [{ type: 'tool_use', name: 'Agent', id, input: { description: 'The rope', model: 'large', prompt: 'harbour/first-boat: more sound, write to a@example.org' } }];
const started = (id: string, maker: string): unknown[] => [{ type: 'tool_result', tool_use_id: id, content: `agentId: ${maker}` }];

it('each talk gets a page of its own, addresses masked, also two of one name in one minute', async () => {
  const { call, put, read } = studio();
  put('greenlight.json', '{"name": "Low tide", "talks": ["talks/one.jsonl"]}');
  put('talks/one.jsonl', line('assistant', '2026-12-01T10:00:00', agent('t1')) + line('assistant', '2026-12-01T10:00:20', agent('t2'))
    + line('user', '2026-12-01T10:01:00', started('t1', 'aaa')) + line('user', '2026-12-01T10:01:00', started('t2', 'bbb')) + '{"half a li');
  expect(await call('record')).toMatchObject({ code: 0, out: '2 talks in studio/record' });
  expect(read('studio/record/2026-12-01/1000-the-rope-2.md')).toContain('# The rope\n\n## 10:00 The director\n\nharbour/first-boat: more sound, write to (an address)\n');
  expect(JSON.parse(read('studio/record/index.json'))[0]).toMatchObject({ page: '2026-12-01/1000-the-rope.md', model: 'large', turns: 1, works: ['harbour/first-boat', 'sound'] });
});

it('says which session is not there', async () => {
  const { call, put } = studio();
  expect(await call('record')).toMatchObject({ code: 1 });
  put('greenlight.json', '{"talks": ["talks/none.jsonl"]}');
  expect((await call('record')).err).toMatch(/^There is no session .*none\.jsonl\.$/);
});
