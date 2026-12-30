/** What the director's program sends, as news for the page: nothing that was meant for the patron may fall away. */
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from 'vitest';
import { told } from '../server/director/claude.ts';

const from = (content: object[], more: object = {}) => told({ type: 'assistant', parent_tool_use_id: null, message: { content }, ...more } as unknown as SDKMessage, { stopping: false, steps: new Set() });
const step = { type: 'tool_use', id: 't1', name: 'Read', input: { file_path: 'a.md' } };

describe('words of the director', () => {
  it('are told when they come as a text', () => expect(from([{ type: 'text', text: 'The gull is clean. ' }])).toContainEqual({ is: 'says', words: 'The gull is clean.' }));
  it('are told when they come as thinking before a step', () =>
    expect(from([{ type: 'thinking', thinking: '' }, { type: 'thinking', thinking: 'The gull is clean.\n\n' }, step]).map((h) => h.is)).toEqual(['works', 'says', 'does']));
  it('are not made up from thinking without words', () => expect(from([{ type: 'thinking', thinking: '' }, step]).map((h) => h.is)).toEqual(['works', 'does']));
  it('of a maker stay with the maker', () => expect(from([{ type: 'text', text: 'Hm.' }], { parent_tool_use_id: 't0' })).toEqual([]));
});
