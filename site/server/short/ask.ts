/** The one call to a model, on the account chosen in Settings. The agent program is known in director/claude.ts. */
import { tmpdir } from 'node:os';
import type { Chosen } from './desk.ts';

export async function askForLines(account: string | undefined, model: Chosen, system: string, words: string): Promise<string> {
  const { askedOnce } = await import('../director/claude.ts');
  return (await askedOnce({ system, words, model, account, cwd: tmpdir() })).text;
}
