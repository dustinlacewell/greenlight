/** A copy of the invented production in a temporary folder, and the command called on it as an agent calls it. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { onTestFinished } from 'vitest';
import { main } from '../../../command/main.ts';
import type { World } from '../../../command/command.ts';

export const NOW = '2026-12-02T16:00:00';
export interface Answer { code: number; out: string; err: string }

/** `world`: what a test hands in instead of ours. No program runs unless it brings one. */
export function studio(world: Partial<World> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'greenlight-command-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  cpSync(resolve(import.meta.dirname, '../invented'), root, { recursive: true });
  const call = async (...typed: string[]): Promise<Answer> => {
    const [out, err]: string[][] = [[], []];
    const code = await main(typed, {
      now: () => new Date(NOW), env: {}, folder: root, run: () => null, pause: async () => {}, input: async () => '', say: (words = '') => { out.push(words); }, warn: (words) => { err.push(words); }, ...world,
    });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  /** A page of the production, written an hour before now. */
  const put = (name: string, text: string): void => {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
    const then = new Date(+new Date(NOW) - 3_600_000);
    utimesSync(join(root, name), then, then);
  };
  return { root, call, put, read: (name: string): string => readFileSync(join(root, name), 'utf8') };
}
