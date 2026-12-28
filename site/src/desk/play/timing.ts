/**
 * Forty seconds for all drafts: one they spoke about stands as long as its words take to read, the silent ones share
 * the rest. Where the words need more than there is, they stop earlier, at the end of a thought (excerpts.ts). Pure.
 */
import type { PlayDraft } from '../../../server/read/play.ts';
import { excerpts, reading } from './excerpts.ts';

export interface Cue { words: string; hour?: string; from: number; to: number }
export interface Beat { draft: PlayDraft; from: number; to: number; cues: Cue[] }

export const TOTAL = 40;
export const SILENT_LEAST = 0.4;
const SILENT_MOST = 4;
const LAST_LEAST = 1.5;

export function beatsOf(drafts: PlayDraft[]): Beat[] {
  const silent = drafts.filter((d) => !d.said.length).length;
  // The last draft is where it all led to: it is never a blink.
  const extra = drafts.at(-1)?.said.length ? 0 : LAST_LEAST;
  const texts = excerpts(drafts.flatMap((d) => d.said.map((s) => s.words)), TOTAL - extra - silent * SILENT_LEAST);
  const speaking = texts.reduce((n, t) => n + reading(t), 0);
  const share = Math.min(SILENT_MOST, Math.max(SILENT_LEAST, (TOTAL - extra - speaking) / Math.max(1, silent)));
  let at = 0;
  let next = 0;
  return drafts.map((draft, i) => {
    const from = at;
    const cues = draft.said.map((s): Cue => {
      const words = texts[next++];
      const cue = { words, hour: s.hour, from: at, to: at + reading(words) };
      at = cue.to;
      return cue;
    });
    if (!cues.length) at += i === drafts.length - 1 ? share + extra : share;
    return { draft, from, to: at, cues };
  });
}

/** The words that stand at a moment of a draft; its last ones stay to its end. */
export const cueAt = (beat: Beat, second: number): Cue | undefined => beat.cues.find((c) => second < c.to) ?? beat.cues.at(-1);

/** Cropped to fill its place, or shown whole where too much would be cut off. */
export const fills = (picture: number, place: number): boolean => Math.min(picture, place) / Math.max(picture, place) >= 0.68;
