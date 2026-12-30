/** A crew as the hooks of the Claude Agent SDK. The director's own steps and turns pass through untouched. */
import type { HookCallback, Options } from '@anthropic-ai/claude-agent-sdk';
import { MOST, type Crew } from './crew.ts';

/** In seconds: longer than any maker is held, or the program would give the hook up first. */
const TIMEOUT = MOST / 1000 + 120;

export function hooksOf(crew: Crew): NonNullable<Options['hooks']> {
  /** News must never break a step. */
  const quietly = (act: HookCallback): HookCallback => async (...given) => {
    try { return await act(...given); } catch (e) { console.error('the news:', (e as Error).message); return {}; }
  };
  return {
    PostToolBatch: [{ hooks: [quietly(async (input) => {
      if (input.hook_event_name !== 'PostToolBatch' || !input.agent_id) return {};
      const words = crew.step({ agent: input.agent_id, calls: input.tool_calls });
      return words ? { hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: words } } : {};
    })] }],
    SubagentStop: [{ timeout: TIMEOUT, hooks: [quietly(async (input, _, { signal }) => {
      if (input.hook_event_name !== 'SubagentStop') return {};
      const background = !!input.background_tasks?.some((t) => t.id === input.agent_id);
      const reason = await crew.ends({ agent: input.agent_id, background, signal });
      return reason ? { decision: 'block', reason } : {};
    })] }],
  };
}
