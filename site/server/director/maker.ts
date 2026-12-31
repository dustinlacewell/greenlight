/**
 * The kind of agent the director starts for a job: what it is told and which tools it has stand in greenlight's own page
 * (template/maker-agent.md). Without a kind of its own it would carry every tool and skill of the account from its first step on.
 */
import { join } from 'node:path';
import { belowTheLine, read, TEMPLATES } from './who.ts';

export interface Maker { description: string; prompt: string; tools: string[] }

export function makers(page = read(join(TEMPLATES, 'maker-agent.md'))): Record<string, Maker> {
  const tools = /^tools: (.+)$/m.exec(page)?.[1].split(',').map((name) => name.trim()).filter(Boolean) ?? [];
  if (!tools.length) return {};
  return { maker: { description: 'One job of the film, for one department. Its order names the `greenlight begin` it runs first.', prompt: belowTheLine(page), tools } };
}
