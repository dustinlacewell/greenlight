/**
 * Asks Claude Code what is used of the plan's week and of its five hours, for the login the director has too. A session is opened for the
 * question and closed after it: no word is said to a model, so it costs nothing. The call is marked as one that may change;
 * whatever else comes back is read as "not known".
 */
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Allowance, Used } from '../../../core/rules/pace.ts';
import { directorsEnv } from '../director/env.ts';
import { mailbox } from '../director/mailbox.ts';

const PATIENCE = 30_000;

function read(told: unknown): Used | undefined {
  const one = told as { utilization?: unknown; utilization_precise?: unknown; resets_at?: unknown } | null | undefined;
  const used = one?.utilization_precise ?? one?.utilization;
  const resets = typeof one?.resets_at === 'string' ? Date.parse(one.resets_at) : NaN;
  return typeof used === 'number' && Number.isFinite(used) && Number.isFinite(resets) ? { used, resets } : undefined;
}
/** Nothing where the login has no such week: a key that is paid by use. The five hours are missing while none run. Pure. */
export function allowanceIn(told: unknown): Allowance | undefined {
  const limits = (told as { rate_limits?: { seven_day?: unknown; five_hour?: unknown } | null } | null | undefined)?.rate_limits;
  const [week, five] = [read(limits?.seven_day), read(limits?.five_hour)];
  return week && { ...week, ...(five ? { five } : {}) };
}

export async function askClaude(root: string, account?: string): Promise<Allowance | undefined> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: { cwd: root, env: directorsEnv(process.env, account), persistSession: false, settings: { disableAllHooks: true }, strictMcpConfig: true, mcpServers: {} },
  });
  let late: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('no answer')), PATIENCE); });
  // Its answers come only while its messages are read.
  void (async () => { try { for await (const _ of session); } catch { /* the question fails too, and says so */ } })();
  try {
    return allowanceIn(await Promise.race([session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }), tooLate]));
  } finally { clearTimeout(late); words.close(); session.close(); }
}
