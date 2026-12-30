/**
 * Marks given on this page that the film's words may not show yet: the mark is lit from the moment it is given, and
 * what was marked stands in "Judged today" at once. Gone as soon as the film's words say the same.
 */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { Media } from '../../shared/types.ts';

export interface Judged { file: string; thing: string; ts: number; grade: Grade }

const given = new Map<string, Judged>();

export const giveMark = (file: string, thing: string, grade: Grade): void => void given.set(file, { file, thing, grade, ts: Date.now() });
/** Undo. */
export const takeMark = (file: string): void => void given.delete(file);
export const givenMarks = (): Judged[] => [...given.values()];

/** The mark a film wears for them now. */
export function wornBy(m: Pick<Media, 'path' | 'grade'>): Grade | undefined {
  if (m.grade && given.get(m.path)?.grade === m.grade) given.delete(m.path);
  return given.get(m.path)?.grade ?? m.grade;
}
