/** The scrub sheet of a film: small frames of it in one picture, at equal steps, row by row. Pure. */

/** `step`: seconds from one frame to the next, the first at 0. `width` and `height`: of one frame. */
export interface ScrubSheet { columns: number; rows: number; count: number; step: number; width: number; height: number }

const STEP = 0.5;
const MOST = 240;
const COLUMNS = 16;
const WIDTH = 240;

export function scrubSheet(film: { seconds: number; width: number; height: number }): ScrubSheet | undefined {
  if (!(film.seconds > 0 && film.width > 0 && film.height > 0)) return undefined;
  const step = Math.max(STEP, film.seconds / MOST);
  // A hair less, so that a film of exactly ten seconds has no frame after its end.
  const count = Math.min(MOST, Math.max(1, Math.ceil(film.seconds / step - 1e-6)));
  const columns = Math.min(COLUMNS, count);
  return { columns, rows: Math.ceil(count / columns), count, step, width: WIDTH, height: Math.max(2, Math.round((WIDTH * film.height) / film.width / 2) * 2) };
}

/** The place on the sheet of the frame at a second of the film, counted in frames. */
export function scrubCell(sheet: ScrubSheet, second: number): { column: number; row: number } {
  const n = Math.min(sheet.count - 1, Math.max(0, Math.floor(second / sheet.step + 1e-6)));
  return { column: n % sheet.columns, row: Math.floor(n / sheet.columns) };
}
