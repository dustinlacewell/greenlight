/** A crew as the hooks of the Claude Agent SDK. The director's own turns pass through untouched; of its steps it hears only the pace. */
import type { HookCallback, Options } from '@anthropic-ai/claude-agent-sdk';
import { MOST, type Crew } from './crew.ts';

/** In seconds: longer than any maker is held, or the program would give the hook up first. */
const TIMEOUT = MOST / 1000 + 120;

/**
 * Claude Code ends a maker in the background that made no progress for ten minutes, and a held one makes none. So the program
 * is told to wait longer than any maker is held. A number that was set by hand stays.
 */
export const patientEnv = (env: Record<string, string | undefined>): Record<string, string | undefined> =>
  ({ ...env, CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS: env['CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS'] ?? String(MOST + 10 * 60_000) });

export function hooksOf(crew: Crew): NonNullable<Options['hooks']> {
  /** News must never break a step. */
  const quietly = (act: HookCallback): HookCallback => async (...given) => {
    try { return await act(...given); } catch (e) { console.error('the news:', (e as Error).message); return {}; }
  };
  return {
    PostToolBatch: [{ hooks: [quietly(async (input) => {
      if (input.hook_event_name !== 'PostToolBatch') return {};
      const words = input.agent_id ? crew.step({ agent: input.agent_id, calls: input.tool_calls }) : crew.toDirector('step');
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
