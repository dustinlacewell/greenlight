/** The patron's own words, each hung on the draft it was said of. Only words that stand between quotes on a page, or that they typed. Pure. */
import { splitSaid } from '../../shared/said.ts';
import type { Note } from './notes.ts';
import type { PlayFile } from './play-line.ts';
import type { Sent } from './sent.ts';
import type { Verdict } from './verdicts.ts';

/** `hour`: when they said it, where that is known. */
export interface PlaySaid { words: string; hour?: string; second?: number }

/** What the pages quote. A director's report of their words has no quotes, and is never shown as theirs. */
export const quotesIn = (page: string): Set<string> => new Set([...page.matchAll(/"([^"\n]+)"/g)].map((m) => m[1]));

/** A verdict's words as they stand in quotes: one piece, or several that the reader has joined. */
export function pieces(words: string, quotes: Set<string>): string[] {
  if (quotes.has(words)) return [words];
  const parts = words.split('  ');
  return parts.every((p) => quotes.has(p)) ? parts : [];
}

const hourIn = (when: string) => /\d\d:\d\d$/.exec(when)?.[0];

/** The draft a note is about: the one it names; the first option picked; else what was last shown, or last made, before it. */
export function draftOf(note: Pick<Note, 'words' | 'file' | 'ts'>, drafts: PlayFile[], sent: Sent[]): string | undefined {
  if (note.file) return drafts.find((d) => d.path === note.file)?.path;
  // The page's clock has no seconds.
  const until = note.ts + 60_000;
  const shown = sent.filter((s) => s.ts < until && drafts.some((d) => d.path === s.file));
  const last = shown.filter((s) => s.ts === Math.max(...shown.map((x) => x.ts)));
  const option = /^Picked options? (\d)/.exec(splitSaid(note.words).head)?.[1];
  const picked = option && last.find((s) => s.note.startsWith(`Option ${option}:`));
  if (picked) return picked.file;
  const of = last.length ? drafts.filter((d) => last.some((s) => s.file === d.path)) : drafts.filter((d) => d.mtime < until);
  return of.at(-1)?.path;
}

export function wordsOn(drafts: PlayFile[], verdicts: Verdict[], quotes: Set<string>, notes: Note[], sent: Sent[]): Map<string, PlaySaid[]> {
  const out = new Map<string, (PlaySaid & { ts: number })[]>();
  const add = (path: string, said: PlaySaid & { ts: number }) => {
    const have = out.get(path) ?? [];
    if (said.words && !have.some((h) => h.words === said.words)) out.set(path, [...have, said].sort((a, b) => a.ts - b.ts));
  };
  const there = new Set(drafts.map((d) => d.path));
  for (const v of verdicts) {
    if (!v.file || !there.has(v.file)) continue;
    for (const words of pieces(v.words, quotes)) add(v.file, { words, hour: hourIn(v.when), ts: v.ts });
  }
  for (const n of notes) {
    const path = draftOf(n, drafts, sent);
    if (path) add(path, { words: splitSaid(n.words).said.trim(), hour: hourIn(n.when), second: n.second, ts: n.ts });
  }
  return new Map([...out].map(([path, said]) => [path, said.map(({ ts: _, ...s }) => s)]));
}
