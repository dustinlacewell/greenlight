/**
 * Asks Claude Code what is used of the plan's week, for the login the director has too. A session is opened for the
 * question and closed after it: no word is said to a model, so it costs nothing. The call is marked as one that may change;
 * whatever else comes back is read as "not known".
 */
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Allowance } from '../../shared/allowance.ts';
import { directorsEnv } from '../director/env.ts';
import { mailbox } from '../director/mailbox.ts';

const PATIENCE = 30_000;

/** Nothing where the login has no such week: a key that is paid by use. Pure. */
export function weekIn(told: unknown): Allowance | undefined {
  const week = (told as { rate_limits?: { seven_day?: { utilization?: unknown; utilization_precise?: unknown; resets_at?: unknown } | null } | null } | null)?.rate_limits?.seven_day;
  const used = week?.utilization_precise ?? week?.utilization;
  const resets = typeof week?.resets_at === 'string' ? Date.parse(week.resets_at) : NaN;
  return typeof used === 'number' && Number.isFinite(used) && Number.isFinite(resets) ? { used, resets } : undefined;
}

export async function askClaude(root: string): Promise<Allowance | undefined> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: { cwd: root, env: directorsEnv(process.env), persistSession: false, settings: { disableAllHooks: true }, strictMcpConfig: true, mcpServers: {} },
  });
  let late: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('no answer')), PATIENCE); });
  // Its answers come only while its messages are read.
  void (async () => { try { for await (const _ of session); } catch { /* the question fails too, and says so */ } })();
  try {
    return weekIn(await Promise.race([session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }), tooLate]));
  } finally { clearTimeout(late); words.close(); session.close(); }
}
