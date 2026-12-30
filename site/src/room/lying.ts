/** Something that lies on a shelf, and how much of a subject the shelf shows. Pure. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { Media } from '../../shared/types.ts';

export interface Lying {
  /** where its file is not name enough */
  id?: string;
  /** none: it is words only */
  media?: Media;
  /** under its picture on the shelf */
  name: string;
  /** where it stands alone: on the large picture, and beside what was said of it */
  title: string;
  /** on its picture */
  badge?: string;
  /** under its name */
  line?: string;
  /** the mark it wears here, where that is not the one of its file */
  wears?: Grade | null;
}
export const idOf = (one: Lying): string => one.id ?? one.media!.path;

/** How many things a subject shows before all are asked for: so many rows, and never a last one alone behind the button. */
export const shownOf = (count: number, columns: number, rows = 2): number => (count <= columns * rows + 1 ? count : columns * rows);
