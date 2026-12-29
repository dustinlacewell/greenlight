/**
 * "Yes, and don't ask again": the rule Claude Code itself proposes for such a question, in words, and kept for this
 * session alone. Nothing of it is written into anybody's settings, and nothing wider than proposed is ever made of it.
 * (No rule for all of `greenlight` at once: `greenlight card` runs any program.) Pure.
 */
import type { PermissionUpdate } from '@anthropic-ai/claude-agent-sdk';

type Rule = Extract<PermissionUpdate, { type: 'addRules' }>['rules'][number];

function ruleWords({ toolName, ruleContent }: Rule): string {
  if (!ruleContent) return `all that ${toolName} does`;
  const start = /^(.*?)(?::\*| \*)$/s.exec(ruleContent)?.[1];
  if (toolName === 'Bash' || toolName === 'PowerShell') return start ? `commands that begin with "${start}"` : `the command "${ruleContent}"`;
  return `${toolName}: ${ruleContent}`;
}
function wordsOf(one: PermissionUpdate): string[] | undefined {
  if (one.type === 'addRules' && one.behavior === 'allow') return one.rules.map(ruleWords);
  if (one.type === 'addDirectories') return one.directories.map((d) => `the folder ${d}`);
  if (one.type === 'setMode' && one.mode === 'acceptEdits') return ['all work on files in this production, also deleting and moving them'];
  return undefined;
}

export interface ForGood { words: string; rules: PermissionUpdate[] }
/** Nothing, where one of the proposals is of another kind than these: a part of them would be another promise. */
export function forGood(proposed: PermissionUpdate[] = []): ForGood | undefined {
  const words = proposed.map(wordsOf);
  if (!words.length || words.some((w) => !w?.length)) return undefined;
  return { words: words.flatMap((w) => w!).join(', '), rules: proposed.map((p) => ({ ...p, destination: 'session' as const })) };
}
