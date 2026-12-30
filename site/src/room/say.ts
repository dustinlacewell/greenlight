/** Where a mark, words and a drawing go when Send is pressed. One press can be two remarks: a mark is about the whole film, words can be about one second of it, or one point of a picture. Beside a drawing the mark goes last, and Undo is about the mark. Pure. */
import type { Grade } from '../../../core/formats/verdicts.ts';

export interface Given {
  film: boolean;
  /** pressed now, and not the one it wears */
  grade?: Grade;
  /** words or a picture are there */
  words: boolean;
  drawn: boolean;
  second?: number;
  /** they are on a point of the picture */
  point?: boolean;
  /** it lies in Judge and waits for an answer */
  waits: boolean;
}
/**
 * `mark`: the mark alone. `answer`: the mark, the words and what is drawn on a still, as one; or words alone, where the thing waits.
 * `note`: words beside it, at their second. `frame`: the drawing, with the words.
 */
export type Letter = 'mark' | 'answer' | 'note' | 'frame';

export const ready = ({ grade, words, drawn }: Given): boolean => !!grade || words || drawn;

export function lettersOf(given: Given): Letter[] {
  const { film, grade, words, drawn, second, point, waits } = given;
  if (!ready(given)) return [];
  if (film && drawn) return grade ? ['frame', 'mark'] : ['frame'];
  // An answer has no room for a point: words on one are a note of their own.
  if (grade) return words && (second !== undefined || point) ? ['mark', 'note'] : ['answer'];
  if (waits && !point) return ['answer'];
  return [drawn ? 'frame' : 'note'];
}

/** The mark that is lit after a press: the one that was pressed, or, pressed again, the one it wore. */
export const pressed = (now: Grade | null | undefined, worn: Grade | undefined, key: Grade): Grade | undefined =>
  (key === worn || key === now ? undefined : key);
