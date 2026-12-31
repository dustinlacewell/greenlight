/** The page of strangers beside a film: what is still missing before it may be shown (docs/formats/first-sight.md). */
import { extname } from 'node:path';
import { shut as notSeen, SIGHT } from '../core/formats/first-sight.ts';
import { isFilm } from '../core/formats/kinds.ts';
import { at, page, type Production } from '../core/production.ts';
import { isFile, markOf } from '../core/store/files.ts';

export const sightPageOf = (film: string): string => `${film.slice(0, film.length - extname(film).length)}${SIGHT}`;

/** One sentence that says why this may not go to the patron; '' when it may. Only films need strangers. */
export function shut(p: Production, file: string): string {
  if (!isFilm(file)) return '';
  const full = at(p, file);
  const reason = notSeen(page(p, sightPageOf(file)), isFile(full) ? markOf(full) : '');
  return reason && `${reason} Next: greenlight first-sight ${file}`;
}
