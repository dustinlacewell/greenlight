/**
 * The director as a Claude session, through the Claude Agent SDK. It is loaded only when
 * the first words are sent. Login, model and permissions are Claude Code's own: nothing is allowed here beforehand, no key
 * is read, and what the program writes to its error line stays unwritten.
 */
import type { CanUseTool, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { AtWork } from '../../shared/director.ts';
import { directorsEnv } from './env.ts';
import { forGood } from './for-good.ts';
import { mailbox } from './mailbox.ts';
import type { Heard, Runner } from './runner.ts';

/** Without a terminal these have no place: the director asks in words instead. */
const NOT_HERE = ['AskUserQuestion', 'EnterPlanMode', 'ExitPlanMode'];

type Hear = (heard: Heard) => void;
const message = (words: string): SDKUserMessage => ({ type: 'user', message: { role: 'user', content: words }, parent_tool_use_id: null });

/**
 * What a part says to the patron. Words written just before a step can come as thinking, in short: thinking that carries words
 * is meant to be seen, and all other thinking comes empty.
 */
const spoken = (part: { type: string; text?: string; thinking?: string }): string => ((part.type === 'text' ? part.text : part.type === 'thinking' ? part.thinking : '') ?? '').trim();

/** One message of the program, as news. `held`: what is remembered from one message to the next. */
export function told(m: SDKMessage, held: { until?: number; error?: string; stopping: boolean; steps: Set<string> }): Heard[] {
  if (m.type === 'assistant') {
    if (m.parent_tool_use_id) return [];
    // An error stands in the talk of the session as if the director had said it. It is no answer.
    if (m.error) { held.error = m.error; return []; }
    for (const part of m.message.content) if (part.type === 'tool_use') held.steps.add(part.id);
    return [{ is: 'works' }, ...m.message.content.flatMap((part): Heard[] =>
      spoken(part) ? [{ is: 'says', words: spoken(part) }]
        : part.type === 'tool_use' ? [{ is: 'does', tool: part.name, input: (part.input ?? {}) as Record<string, unknown> }] : [])];
  }
  if (m.type === 'user') {
    const parts = m.parent_tool_use_id || typeof m.message.content === 'string' ? [] : m.message.content;
    for (const part of parts) if (part.type === 'tool_result') held.steps.delete(part.tool_use_id);
    return [];
  }
  if (m.type === 'stream_event') {
    if (m.parent_tool_use_id) return [];
    // All that the steps before it brought is in: from here on it thinks about it.
    if (m.event.type === 'message_start') return [{ is: 'thinks', anew: true }];
    if (m.event.type !== 'content_block_start') return [];
    const part = m.event.content_block;
    return part.type === 'text' ? [{ is: 'writes' }] : part.type === 'tool_use' ? [{ is: 'writes', tool: part.name }] : [{ is: 'thinks' }];
  }
  if (m.type === 'rate_limit_event') {
    held.until = m.rate_limit_info.status === 'rejected' && m.rate_limit_info.resetsAt ? m.rate_limit_info.resetsAt * 1000 : undefined;
    return [];
  }
  if (m.type === 'result') {
    const { error, stopping } = held;
    held.error = undefined;
    held.stopping = false;
    held.steps.clear();
    if (stopping || (m.subtype === 'success' && !m.is_error)) return [{ is: 'rests' }];
    const text = m.subtype === 'success' ? m.result : m.errors.join('\n');
    return [{ is: 'trouble', error: error ?? '', text, until: held.until }];
  }
  if (m.type !== 'system') return [];
  if (m.subtype === 'init') return [{ is: 'session', id: m.session_id }];
  if (m.subtype === 'api_retry') return [{ is: 'retries', error: m.error, text: m.error_status === null ? 'connection error' : '' }];
  if (m.subtype === 'background_tasks_changed') {
    return [{ is: 'atWork', list: m.tasks.filter((t) => !t.ambient).map((t): AtWork => ({ id: t.task_id, what: t.description, maker: /agent/.test(t.task_type) })) }];
  }
  return [];
}

/** Every question goes to the patron. Nobody answers in their place, and no time runs out. */
const asker = (hear: Hear): CanUseTool => (tool, input, { signal, toolUseID, agentID, blockedPath, suggestions, suppressAlwaysAllowRule }) => new Promise((done) => {
  const gone = () => { hear({ is: 'withdrawn', id: toolUseID }); done({ behavior: 'deny', message: 'It was stopped before they answered.' }); };
  if (signal.aborted) return gone();
  signal.addEventListener('abort', gone, { once: true });
  const always = suppressAlwaysAllowRule ? undefined : forGood(suggestions);
  hear({
    is: 'asks', forGood: always?.words, id: toolUseID, tool, input, maker: !!agentID, outside: blockedPath,
    answer(yes, forIt) {
      signal.removeEventListener('abort', gone);
      done(yes ? { behavior: 'allow', updatedInput: input, ...(forIt && always ? { updatedPermissions: always.rules } : {}) }
        : { behavior: 'deny', message: 'They said no. Do not try to reach the same in another way. Say in one sentence what it was for, or go on with something else.' });
    },
  });
});

/** Where the patron wants no questions. What the safety check lets through never comes here; the rest is not done. */
export const nobodyAsked: CanUseTool = async () => ({
  behavior: 'deny',
  message: 'The safety check did not let this through, and the patron is not asked on this page. Do not try to reach the same in another way. Go on with something else. If the work cannot do without it, tell them in one sentence what is needed.',
});

export const claude: Runner = async ({ folder, instructions, resume, model, neverAsks }, hear) => {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: {
      cwd: folder, resume, ...(model ? { model } : {}), env: directorsEnv(process.env),
      permissionMode: neverAsks ? 'auto' : 'default', canUseTool: neverAsks ? nobodyAsked : asker(hear), disallowedTools: NOT_HERE, includePartialMessages: true,
      systemPrompt: { type: 'preset', preset: 'claude_code', append: instructions },
    },
  });
  const held: Parameters<typeof told>[1] = { stopping: false, steps: new Set() };
  let over = false;
  const end = (text: string) => { if (!over) hear({ is: 'ended', text }); over = true; };
  void (async () => {
    try {
      for await (const m of session) for (const heard of told(m, held)) if (!over) hear(heard);
      end('');
    } catch (e) { end((e as Error).message); }
  })();
  return {
    send: (said) => words.put(message(said)),
    async stop() { held.stopping = true; await session.interrupt(); },
    stopOne: (id) => session.stopTask(id),
    // Each by its name: without one, the steps of its makers would be let go of too.
    async letGo() { for (const id of [...held.steps]) await session.backgroundTasks(id); },
    end() { over = true; words.close(); session.close(); },
  };
};
