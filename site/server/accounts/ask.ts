/**
 * Asks Claude Code whether an account is signed in, and what it has left. A session is opened under its folder and closed
 * again: no word is said to a model. The login itself is only ever opened by Claude Code.
 */
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { AccountState } from '../../shared/accounts.ts';
import type { Allowance } from '../../../core/rules/pace.ts';
import { allowanceIn } from '../allowance/ask.ts';
import { directorsEnv } from '../director/env.ts';
import { mailbox } from '../director/mailbox.ts';

const PATIENCE = 30_000;
export interface Told { state: AccountState; limits?: Allowance }

/** Who it is stays unread: only whether there is somebody. Pure. */
export function stateIn(told: { tokenSource?: string; apiKeySource?: string; apiProvider?: string; subscriptionType?: string } | undefined): AccountState {
  if (!told) return 'unknown';
  const nobody = told.tokenSource === 'none' && (!told.apiKeySource || told.apiKeySource === 'none') && !told.subscriptionType;
  return nobody && (told.apiProvider ?? 'firstParty') === 'firstParty' ? 'signed-out' : 'signed-in';
}

export async function askAccount(root: string, folder?: string): Promise<Told> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: { cwd: root, env: directorsEnv(process.env, folder), persistSession: false, settings: { disableAllHooks: true }, strictMcpConfig: true, mcpServers: {} },
  });
  let late: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('no answer')), PATIENCE); });
  tooLate.catch(() => { /* whoever waits hears it */ });
  void (async () => { try { for await (const _ of session); } catch { /* the questions fail too */ } })();
  try {
    const state = stateIn(await Promise.race([session.accountInfo(), tooLate]));
    if (state !== 'signed-in') return { state };
    const limits = await Promise.race([session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true }), tooLate]).then(allowanceIn, () => undefined);
    return { state, ...(limits ? { limits } : {}) };
  } finally { clearTimeout(late); words.close(); session.close(); }
}
