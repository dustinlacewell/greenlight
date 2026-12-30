/** Asks Claude Code which models it has, and how long a talk each of them holds. No word is said to a model: it costs nothing. */
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Told } from './grid.ts';
import { directorsEnv } from './env.ts';
import { mailbox } from './mailbox.ts';

const PATIENCE = 45_000;
export interface Asked { told: Told[]; holds: Map<string, number> }

/** `window`: the size they chose for the memory of the talk. How long a talk may be with a model hangs on it. */
export async function askModels(root: string, window?: number, account?: string): Promise<Asked> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk');
  const words = mailbox<SDKUserMessage>();
  const session = query({
    prompt: words.all,
    options: { cwd: root, env: directorsEnv(process.env, account), persistSession: false, settings: { disableAllHooks: true, ...(window ? { autoCompactWindow: window } : {}) }, strictMcpConfig: true, mcpServers: {} },
  });
  let late: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('no answer')), PATIENCE); });
  void (async () => { try { for await (const _ of session); } catch { /* the question fails too, and says so */ } })();
  async function all(): Promise<Asked> {
    const told: Told[] = await session.supportedModels();
    const holds = new Map<string, number>();
    // The list does not say it. The session tells it of the model it is set to.
    for (const { value } of told) {
      try {
        await session.setModel(value);
        const { autoCompactThreshold, isAutoCompactEnabled, maxTokens } = await session.getContextUsage({ detail: 'summary' });
        holds.set(value, isAutoCompactEnabled && autoCompactThreshold ? autoCompactThreshold : maxTokens);
      } catch { /* not known of this one */ }
    }
    return { told, holds };
  }
  try { return await Promise.race([all(), tooLate]); } finally { clearTimeout(late); words.close(); session.close(); }
}
