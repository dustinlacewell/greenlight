/**
 * A recorded talk as somebody reads it who has nothing to do with tools: whole paths become their last name, and the
 * lines that only set the frame of the job (time, number of calls, commands that are not allowed) go. Pure.
 */
import { DIR } from '../../shared/folders.ts';
import type { TalkTurn } from '../../shared/effort.ts';
import type { StudioTurn } from '../../shared/studio-types.ts';

/** A path from the top of a disk. */
const ROOT = /`?(?<![\w/])(?:[A-Z]:[\\/]|\/(?:home|Users|mnt)\/)([\w.*{}\\/-]*)`?/g;
/** A path from the top of the production, by the folders its pages lie in. */
const inside = () => new RegExp(`\`?(?:${[...new Set(Object.values(DIR).map((d) => d.split('/')[0]))].join('|')})\\/(?:[\\w.*{},-]+\\/)*([\\w.*{},-]+)\\/?\`?`, 'g');
const NOISE = [
  /<([a-z-]+-reminder|task-notification|local-command-[a-z]+)>[\s\S]*?<\/\1>/g,
  /^\s*[-*]?\s*(\*\*)?(Budget|Limit|Time limit|Tool calls?)\b[^\n]*$/gim,
  /^\s*[-*]?\s*(Rules?:\s*)?no git commands\b[^\n]*$/gim,
  /^\s*(agentId|usage|tool_uses|total_tokens|duration_ms)\b[^\n]*$/gim,
];
const last = (path: string) => path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? '';

export function plainly(text: string): string {
  const quiet = NOISE.reduce((t, form) => t.replace(form, ''), text);
  return quiet.replace(ROOT, (_, rest: string) => last(rest) || 'the production’s folder').replace(inside(), (_, name: string) => name)
    .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

export const chat = (turns: StudioTurn[]): TalkTurn[] =>
  turns.map((t) => ({ who: t.who, hour: t.hour, text: plainly(t.text) })).filter((t) => t.text);

/** A page on which makers write to each other: each by the name that stands there. */
export const among = (said: { who: string; time: string; body: string }[]): TalkTurn[] =>
  said.map((s) => ({ who: /director/i.test(s.who) ? 'director' as const : 'maker' as const, name: s.who, hour: s.time.padStart(s.time ? 5 : 0, '0'), text: plainly(s.body) })).filter((t) => t.text);
