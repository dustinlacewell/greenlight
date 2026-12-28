/** Points on one still of a sheet. A note keeps them as parts of the whole sheet, which is the file it names. Pure. */
import type { MadeCell } from '../../server/model/made-types.ts';
import type { Mark } from '../film/FilmView.tsx';

/** A point of the still, as a point of its sheet. */
export const onSheet = (x: number, y: number, c?: MadeCell): { x: number; y: number } =>
  (c ? { x: (c.x + x * c.w) / c.of.w, y: (c.y + y * c.h) / c.of.h } : { x, y });

/** A point of the sheet, as a point of the still; nothing where it lies on another still. */
export function onStill(x: number, y: number, c?: MadeCell): { x: number; y: number } | undefined {
  if (!c) return { x, y };
  const at = { x: (x * c.of.w - c.x) / c.w, y: (y * c.of.h - c.y) / c.h };
  return at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1 ? at : undefined;
}

/** The place of the still itself, so that a note on it says which of them is meant. */
export const middle = (file: string, c: MadeCell): Mark => ({ file, ...onSheet(0.5, 0.5, c) });
