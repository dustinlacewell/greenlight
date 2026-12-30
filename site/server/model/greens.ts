/**
 * The green light of a piece. A production with a timeline keeps it there; else it stands in the patron's notes: the
 * newest one of these words on the piece, unless it was taken off again. Pure.
 */
import type { Green } from '../../../core/formats/timeline.ts';
import { GREEN_WORDS } from '../../shared/green.ts';
import type { Note } from '../read/notes.ts';

export const TAKEN_OFF = 'the green light was taken off or changed';
const LIGHTS = Object.entries(GREEN_WORDS) as [Green, string][];
const lightOf = (words: string): Green | undefined => LIGHTS.find(([, w]) => words === w || words.startsWith(`${w}: `))?.[0];

export function greenOf(notes: Note[], id: string): Green | undefined {
  return notes.filter((n) => n.id === id && !n.answer?.startsWith(TAKEN_OFF)).sort((a, b) => b.ts - a.ts).map((n) => lightOf(n.words)).find(Boolean);
}
