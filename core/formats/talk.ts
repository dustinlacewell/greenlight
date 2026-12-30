/** The room of a piece: how a turn is written and who was called (docs/formats/room-talk.md). Pure. */
import { every, pattern } from './patterns.ts';

export interface Turn { time: string; who: string; words: string }
export const MOST_WORDS = 120;

export const turnText = (t: Turn): string => `**${t.time} ${t.who}:** ${t.words}\n\n`;
/** The turns as the command writes them, one line each. */
export const turns = (page: string): Turn[] => page.split('\n').flatMap((line) => {
  const m = pattern(String.raw`^\*\*(\d\d:\d\d) ([\w-]+):\*\* (.*)$`).exec(line);
  return m ? [{ time: m[1], who: m[2], words: m[3] }] : [];
});

/** `light-2` is a second maker of `light`. */
export const tradeOf = (name: string): string => name.replace(/-\d+$/, '');

const CALL = pattern(String.raw`(?:^|[.!?] )((?:[a-z][\w-]*)(?:, [a-z][\w-]*)*): `, 'g');
export const called = (words: string): Set<string> => new Set(every(CALL, words).flatMap((m) => m[1].split(', ')));
/** Does this turn ask something of me? The director's words are for everybody. */
export function speaksTo(me: string, { who, words }: Turn): boolean {
  if (who === me) return false;
  const names = called(words);
  return who === 'director' || ['all', me, tradeOf(me)].some((name) => names.has(name));
}

const SHOWN = pattern(String.raw`[\w./-]+\.(?:png|jpg|jpeg|webp|gif|mp4|webm|mov|mkv|wav|flac|mp3|ogg)\b`, 'g');
/** The newest thing each voice has shown, in the order they first spoke. */
export function shown(page: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const { who, words } of turns(page)) {
    const file = every(SHOWN, words).at(-1)?.[0];
    if (file) out.set(who, file);
  }
  return out;
}
