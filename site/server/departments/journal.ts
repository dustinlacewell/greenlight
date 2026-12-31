/** The journal a department keeps of itself, by the names of its chapters. Pure. */
import { front } from '../read/studio-parse.ts';
import { cut, upper } from './words.ts';

export interface Journal { next?: string; argument?: string }

const part = (text: string, named: RegExp): string | undefined =>
  front(text).body.split(/^## +/m).slice(1).find((p) => named.test(p.split('\n', 1)[0]));
/** The text under the heading whose words match, numbers and order left aside. */
export function chapter(text: string, named: RegExp): string | undefined {
  return part(text, named)?.split('\n').slice(1).join('\n').replace(/^\s*- \[[ x]\].*(\n {2,}.*)*$/gm, '').trim() || undefined;
}
/** "4. The next rung: steer by ear": the heading may name the rung itself. */
const named = (text: string, chapterIs: RegExp): string | undefined => /:\s*(.+)$/.exec(part(text, chapterIs)?.split('\n', 1)[0] ?? '')?.[1];

export function journalOf(text: string): Journal {
  const next = chapter(text, /next rung/i);
  return {
    next: next && upper((named(text, /next rung/i) ?? /\*\*(.+?)\*\*/.exec(next)?.[1] ?? cut(next.split(/(?<=[.!?])\s/)[0], 160)).replace(/[`*]/g, '').replace(/[.:]$/, '')),
    argument: [named(text, /argument/i)?.replace(/^.*$/, (q) => `**${upper(q.replace(/[*`]/g, ''))}**`), chapter(text, /argument/i)].filter(Boolean).join('\n\n') || undefined,
  };
}
