/** The small picture of a film on a card; its own frames as soon as one is on it, with a line where one is. */
import type { Media } from '../../shared/types.ts';
import { scrubCell } from '../../shared/scrub.ts';
import { faceUrl, sheetOf } from './sheets.ts';

const share = (n: number, of: number) => (of > 1 ? (100 * n) / (of - 1) : 0);

/** `second`: the one that is looked at, if any */
export function Face({ film, second }: { film: Media; second?: number }) {
  const sheet = second === undefined ? undefined : sheetOf(film);
  const cell = sheet && scrubCell(sheet.grid, second!);
  return (
    <>
      <img src={faceUrl(film)} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      {sheet && cell && <s style={{ aspectRatio: `${sheet.grid.width} / ${sheet.grid.height}`, backgroundImage: `url("${sheet.url}")`, backgroundSize: `${sheet.grid.columns * 100}% ${sheet.grid.rows * 100}%`,
        backgroundPosition: `${share(cell.column, sheet.grid.columns)}% ${share(cell.row, sheet.grid.rows)}%` }} />}
      {second !== undefined && !!film.seconds && <em style={{ left: `${100 * Math.min(1, second / film.seconds)}%` }} />}
    </>
  );
}
