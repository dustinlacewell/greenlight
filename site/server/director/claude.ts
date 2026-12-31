/**
 * The director as a Claude session, through the Claude Agent SDK. It is loaded only when
 * the first words are sent. Login, model and permissions are Claude Code's own: nothing is allowed here beforehand, no key
 * is read, and what the program writes to its error line stays unwritten.
 */
import { homedir } from 'node:os';
import type { CanUseTool, EffortLevel, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Size } from '../../shared/director.ts';
import { PICTURE } from '../../shared/steps.ts';
import { memoryFolder, standardFolder } from '../accounts/places.ts';
import type { Agent, Heard as RoomHeard, Order as RoomOrder } from '../deliver/agent.ts';
import { hooksOf, patientEnv } from '../news/hooks.ts';
import { directorsEnv } from './env.ts';
import { forGood } from './for-good.ts';
import { makers } from './maker.ts';
import { masked } from './mask.ts';
import { mailbox } from './mailbox.ts';
import type { Heard, Runner } from './runner.ts';
import { tasks, type Tasks } from './tasks.ts';
import { isLostSession, kindOfError } from './trouble.ts';

/** Signs of one command's output that go into the talk; Claude Code keeps the rest in a file. What stands in a talk is paid for again at every step. */
const MOST_SAID = '12000';
/** Without a terminal these have no place: the director asks in words instead. */
/** The site itself keeps the hours and shows what a review found. */
const NOT_HERE = ['AskUserQuestion', 'EnterPlanMode', 'ExitPlanMode', 'ScheduleWakeup', 'ReportFindings'];

type Hear = (heard: Heard) => void;
const message = (words: string): SDKUserMessage => ({ type: 'user', message: { role: 'user', content: words }, parent_tool_use_id: null });

/**
 * What a part says to the patron. Words written just before a step can come as thinking, in short: thinking that carries words
 * is meant to be seen, and all other thinking comes empty.
 */
const spoken = (part: { type: string; text?: string; thinking?: string }): string => ((part.type === 'text' ? part.text : part.type === 'thinking' ? part.thinking : '') ?? '').trim();

/** What is remembered from one message to the next. */
export interface Held {
  until?: number;
  error?: string;
  stopping: boolean;
  /** the steps that are waited for, and those that go on in the background */
  steps: Set<string>;
  beside: Set<string>;
  /** "/compact" was sent: the program's own words about it are not the director's */
  compacts?: boolean;
  tasks: Tasks;
}
export const nothingHeld = (): Held => ({ stopping: false, steps: new Set(), beside: new Set(), tasks: tasks() });

interface Part { type: string; text?: string }
const textOf = (content: unknown): string => (typeof content === 'string' ? content
  : Array.isArray(content) ? (content as Part[]).map((p) => (p.type === 'text' ? p.text ?? '' : p.type === 'image' ? PICTURE : '')).filter(Boolean).join('\n') : '');
/** The program did not wait for it: the step's end comes later, as news of a task. */
function goesOn(result: unknown): boolean {
  const r = result as { backgroundTaskId?: unknown; status?: unknown; detachedToolCall?: unknown } | null | undefined;
  return !!r && typeof r === 'object' && (!!r.backgroundTaskId || r.status === 'async_launched');
}

/** One message of the program, as news. */
export function told(m: SDKMessage, held: Held): Heard[] {
  if (m.type === 'assistant') {
    if (m.parent_tool_use_id) return [];
    // An error stands in the talk of the session as if the director had said it. It is no answer.
    if (m.error) { held.error = m.error; return []; }
    if (held.compacts && m.message.model === '<synthetic>') return [];
    for (const part of m.message.content) if (part.type === 'tool_use') held.steps.add(part.id);
    return [{ is: 'works' }, ...m.message.content.flatMap((part): Heard[] =>
      spoken(part) ? [{ is: 'says', words: spoken(part) }]
        : part.type === 'tool_use' ? [{ is: 'does', id: part.id, tool: part.name, input: (part.input ?? {}) as Record<string, unknown> }] : [])];
  }
  if (m.type === 'user') {
    const parts = m.parent_tool_use_id || typeof m.message.content === 'string' ? [] : m.message.content;
    return parts.flatMap((part): Heard[] => {
      if (part.type !== 'tool_result') return [];
      const id = part.tool_use_id;
      held.steps.delete(id);
      const beside = goesOn(m.tool_use_result);
      if (beside) held.beside.add(id);
      return [{ is: 'did', id, wrong: !!part.is_error, text: textOf(part.content), ...(beside ? { beside } : {}) }];
    });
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
    held.compacts = false;
    if (stopping || (m.subtype === 'success' && !m.is_error)) return [{ is: 'rests' }];
    const text = m.subtype === 'success' ? m.result : m.errors.join('\n');
    return [{ is: 'trouble', error: error ?? '', text, until: held.until }];
  }
  if (m.type !== 'system') return [];
  if (m.subtype === 'init') return [{ is: 'session', id: m.session_id }];
  if (m.subtype === 'api_retry') return [{ is: 'retries', error: m.error, text: m.error_status === null ? 'connection error' : '' }];
  if (m.subtype === 'status') {
    if (m.status === 'compacting') return [{ is: 'compacting', on: true }];
    return m.compact_result === 'failed' ? [{ is: 'compacting', on: false, failed: m.compact_error ?? '' }] : [];
  }
  if (m.subtype === 'compact_boundary') return [{ is: 'compacted', from: m.compact_metadata.pre_tokens, to: m.compact_metadata.post_tokens }];
  if (m.subtype === 'task_notification') {
    const id = m.tool_use_id;
    return id && held.beside.delete(id) ? [{ is: 'did', id, wrong: m.status === 'failed', text: m.summary }] : [];
  }
  if (m.subtype === 'background_tasks_changed') return [{ is: 'atWork', list: held.tasks.are(m.tasks) }];
  if (m.subtype === 'task_progress') {
    const list = held.tasks.does(m);
    return list ? [{ is: 'atWork', list }] : [];
  }
  return [];
}

type Usage = Awaited<ReturnType<Awaited<ReturnType<typeof import('@anthropic-ai/claude-agent-sdk')['query']>>['getContextUsage']>>;
/** `most`: what the model itself can hold, told with the end of each turn; the limit in the answer is only the window that was set. Pure. */
export const sizeIn = (u: Pick<Usage, 'totalTokens' | 'autoCompactThreshold' | 'isAutoCompactEnabled' | 'model'>, { effort, most }: { effort?: string; most?: number } = {}): Size => ({
  used: u.totalTokens, ...(u.isAutoCompactEnabled && u.autoCompactThreshold ? { window: u.autoCompactThreshold } : {}),
  ...(most ? { most } : {}), ...(u.model ? { model: u.model } : {}), ...(effort ? { effort } : {}),
});

/** The program answers this, and the library's types do not name it: whatever else comes back is "not known". */
async function effortOf(session: object): Promise<string | undefined> {
  try {
    const told = await (session as { getSettings?(): Promise<{ applied?: { effort?: unknown } }> }).getSettings?.();
    return typeof told?.applied?.effort === 'string' ? told.applied.effort : undefined;
  } catch { return undefined; }
}

/** What each model can hold, as the turns told it. It holds for the next session too. */
const limits = new Map<string, number>();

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

/** On another account the director keeps the one memory it has: that of the standard login. */
export const settingsFor = ({ folder, account, compactAt }: { folder: string; account?: string; compactAt?: number }, standard = standardFolder(process.env, homedir())) => ({
  ...(compactAt ? { autoCompactWindow: compactAt } : {}),
  ...(account ? { autoMemoryDirectory: memoryFolder(standard, folder) } : {}),
});

export const claude: Runner = async ({ folder, instructions, resume, model, effort, neverAsks, account, compactAt, crew }, hear) => {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: {
      cwd: folder, resume, ...(model ? { model } : {}), ...(effort ? { effort: effort as EffortLevel } : {}), settings: settingsFor({ folder, account, compactAt }), env: { BASH_MAX_OUTPUT_LENGTH: MOST_SAID, ...(crew ? patientEnv(directorsEnv(process.env, account)) : directorsEnv(process.env, account)) },
      permissionMode: neverAsks ? 'auto' : 'default', canUseTool: neverAsks ? nobodyAsked : asker(hear), disallowedTools: NOT_HERE, agents: makers(), includePartialMessages: true,
      systemPrompt: { type: 'preset', preset: 'claude_code', append: instructions },
      ...(crew ? { hooks: hooksOf(crew) } : {}),
    },
  });
  const held = nothingHeld();
  let over = false;
  const end = (text: string) => { if (!over) hear({ is: 'ended', text }); over = true; };
  void (async () => {
    try {
      for await (const m of session) {
        if (m.type === 'result') for (const [model, used] of Object.entries(m.modelUsage ?? {})) if (used.contextWindow) limits.set(model, used.contextWindow);
        for (const heard of told(m, held)) if (!over) hear(heard);
      }
      end('');
    } catch (e) { end((e as Error).message); }
  })();
  return {
    send: (said) => words.put(message(said)),
    async stop() { held.stopping = true; await session.interrupt(); },
    stopOne: (id) => session.stopTask(id),
    // Each by its name: without one, the steps of its makers would be let go of too.
    async letGo() { for (const id of [...held.steps]) await session.backgroundTasks(id); },
    async size() {
      const [usage, effort] = await Promise.all([session.getContextUsage({ detail: 'summary' }), effortOf(session)]);
      return sizeIn(usage, { effort, most: limits.get(usage.model) });
    },
    async use({ model, effort }) {
      await session.setModel(model);
      await session.applyFlagSettings({ effortLevel: (effort as EffortLevel | undefined) ?? null });
    },
    compact() { held.compacts = true; words.put(message('/compact')); },
    end() { over = true; words.close(); session.close(); },
  };
};

/** Which commands of an agent's shell know that it sits in a room, and in which. */
const ROOM = 'GREENLIGHT_ROOM';
/** Its department and its job: the commands let it speak as nobody else (command/in-a-room.ts). */
const ROOM_ME = 'GREENLIGHT_ROOM_ME';
/** Between the end of a program it waited for and the turn that begins with it there is a moment, in ms. */
const MOMENT = 8000;
/** What is no fault of its own is tried again so much later. */
const LATER: Partial<Record<ReturnType<typeof kindOfError>, number>> = { limit: 30 * 60_000, login: 10 * 60_000, network: 2 * 60_000, busy: 5 * 60_000 };
const MOST_LAST_WORDS = 300;
const readOf = (u: { input_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }): number => u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);

/** One agent of a room, of the kind `maker`, for one turn: it ends when nothing it began runs any more. Nobody is asked whether it may. */
export async function inRoom({ folder, place, department, job, words, resume, between, model, effort, neverAsks, account, compactAt }: RoomOrder & { compactAt?: number; model?: string; effort?: string; neverAsks?: boolean; account?: string }, hear: (heard: RoomHeard) => void): Promise<Agent> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const { maker } = makers();
  const said = mailbox<SDKUserMessage>();
  said.put(message(words));
  const session = query({
    prompt: said.all,
    options: {
      cwd: folder, resume, ...(model ? { model } : {}), ...(effort ? { effort: effort as EffortLevel } : {}), env: { BASH_MAX_OUTPUT_LENGTH: MOST_SAID, ...directorsEnv(process.env, account), [ROOM]: place, [ROOM_ME]: `${department} ${job}` },
      // The others are met in the room, and the director's own memory is not the crew's.
      agent: 'maker', agents: { maker: { ...maker, tools: maker.tools.filter((tool) => tool !== 'SendMessage') } }, disallowedTools: NOT_HERE, mcpServers: {}, strictMcpConfig: true, settings: { autoMemoryEnabled: false, ...(compactAt ? { autoCompactWindow: compactAt } : {}) },
      permissionMode: neverAsks ? 'auto' : 'default', canUseTool: nobodyAsked,
      hooks: { PostToolBatch: [{ hooks: [async () => { const news = between(); return news ? { hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: news } } : {}; }] }] },
    },
  });
  const held = nothingHeld();
  const tokens = { first: 0, read: 0, written: 0 };
  let [over, rests, beside, last] = [false, false, 0, ''];
  let soon: ReturnType<typeof setTimeout> | undefined;
  /** Steps of a turn whose sum didn't come. */
  const open = new Map<string, { read: number; written: number }>();
  const used = () => [...open.values()].reduce<typeof tokens>((sum, u) => ({ ...sum, read: sum.read + u.read, written: sum.written + u.written }), tokens);
  const end = (how: 'rests' | 'broke', trouble?: { error: string; text: string; until?: number }) => {
    if (over) return;
    over = true;
    clearTimeout(soon);
    const later = trouble && LATER[kindOfError(trouble.error, trouble.text)];
    const until = trouble?.until ?? (later ? Date.now() + later : undefined);
    said.close();
    session.close();
    hear({ is: 'ends', how, tokens: used(), words: masked(last).slice(0, MOST_LAST_WORDS), ...(trouble ? { trouble: masked(trouble.text || trouble.error || 'it ended by itself').slice(0, 300) } : {}), ...(until ? { until } : {}), ...(trouble && isLostSession(trouble.text) ? { lost: true } : {}) });
  };
  const settle = () => { clearTimeout(soon); if (rests && !beside) soon = setTimeout(() => { if (rests && !beside) end('rests'); }, MOMENT); };
  const take = (h: Heard) => {
    if (over) return;
    if (h.is === 'session') hear({ is: 'session', id: h.id });
    else if (h.is === 'rests') { rests = true; if (beside) hear({ is: 'waits' }); else end('rests'); }
    else if (h.is === 'trouble') end('broke', h);
    else if (h.is === 'atWork') { beside = h.list.length; settle(); }
    else { if (h.is === 'says') last = h.words; if (h.is === 'works' || h.is === 'does' || h.is === 'says') { rests = false; clearTimeout(soon); hear({ is: 'works' }); } }
  };
  void (async () => {
    try {
      for await (const m of session) {
        if (m.type === 'assistant') { const read = readOf(m.message.usage); tokens.first ||= read; open.set(m.message.id, { read, written: m.message.usage.output_tokens }); }
        if (m.type === 'result') { open.clear(); tokens.read += readOf(m.usage); tokens.written += m.usage.output_tokens; }
        for (const h of told(m, held)) take(h);
      }
      end('broke', { error: '', text: 'its program ended' });
    } catch (e) { end('broke', { error: '', text: (e as Error).message }); }
  })();
  return { tell(more) { if (over) return false; rests = false; clearTimeout(soon); said.put(message(more)); return true; }, end() { over = true; clearTimeout(soon); said.close(); session.close(); return used(); } };
}

const ONCE_PATIENCE = 60_000;
export interface Once { system: string; words: string; model: string; account?: string; cwd: string }
/** `tokens`: all that was read, and all that was written. */
export interface Answered { text: string; tokens: { read: number; written: number } }

/** One question of the site's own and its answer: no tools, nobody's settings, no memory, one turn, and nothing kept. */
export async function askedOnce({ system, words, model, account, cwd }: Once): Promise<Answered> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), ONCE_PATIENCE);
  const session = query({
    prompt: words,
    options: {
      cwd, env: { ...directorsEnv(process.env, account), MAX_THINKING_TOKENS: '0' }, model, systemPrompt: system, tools: [], mcpServers: {}, strictMcpConfig: true, settingSources: [],
      settings: { disableAllHooks: true, autoMemoryEnabled: false, alwaysThinkingEnabled: false }, persistSession: false, maxTurns: 1, thinking: { type: 'disabled' }, abortController: stop,
    },
  });
  try {
    for await (const m of session) {
      if (m.type !== 'result') continue;
      if (m.subtype !== 'success' || m.is_error) throw new Error(m.subtype === 'success' ? m.result : m.errors.join(' '));
      const u = m.usage;
      return { text: m.result, tokens: { read: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), written: u.output_tokens } };
    }
    throw new Error('no answer');
  } finally { clearTimeout(late); session.close(); }
}
