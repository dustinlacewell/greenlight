/** What small pictures there are: their names in the site's cache, and what ffmpeg is told for each. */
import { pages } from '../../shared/folders.ts';
import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { kindOf } from './kinds.ts';

/** Its own cache; a site that may write nothing in the production keeps it elsewhere. All of it may be deleted. */
export const cacheRoot = (root: string): string => process.env.GREENLIGHT_CACHE || join(root, pages.small);

/** The sizes that are made: a list, the desk's small ones, a phone's whole width, a large one. */
const WIDTHS = [160, 360, 780, 1280];
export const widthFor = (asked: number): number => WIDTHS.find((w) => w >= asked) ?? WIDTHS[WIDTHS.length - 1];

/** `cell`: one still of a sheet, "x,y,w,h", cut out of the sheet's own dots. `which`: a film at one of its MOMENTS. */
export type Small = { width: number; cell?: string } | { which: number };

/** The three moments a film is shown as on a phone: a sixth, a half and five sixths of the way through. */
export const MOMENTS = [1 / 6, 1 / 2, 5 / 6];

/** Where in a film its still is looked for: a third in first; others where that gives nothing or is black. */
export const moments = (seconds: number): string[] =>
  (seconds > 0 ? [...[1 / 3, 0.55, 0.75, 0.9, 0.15].map((part) => (seconds * part).toFixed(2)), '0'] : ['0']);

const tagOf = (film: boolean, small: Small): string =>
  ('which' in small ? `m${small.which}-780q7` : film ? `w${small.width}-third` : small.cell ? `w${small.width}-cut${small.cell}` : `w${small.width}`);

/** Where the small picture of a file, as it stands now, is kept. */
export function placeOf(root: string, full: string, small: Small): string {
  const s = statSync(full);
  const name = createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}|${tagOf(kindOf(full) === 'video', small)}`).digest('hex').slice(0, 20);
  return join(cacheRoot(root), `${name}.jpg`);
}

/** The ways to make it, the best first. `seconds`: how long a film is. Pure. */
export function waysTo(full: string, small: Small, seconds: number): string[][] {
  if ('which' in small) {
    // Near its own place first: the second written on it is that place's. Lighter than a still: a phone loads three.
    return [0, 0.06, -0.06, 0.12, -0.12].map((off) => ['-ss', (seconds * (MOMENTS[small.which] + off)).toFixed(2), '-i', full,
      '-frames:v', '1', '-vf', "scale='min(780,iw)':-2", '-pix_fmt', 'yuvj420p', '-q:v', '7', '-threads', '1']);
  }
  const [x, y, w, h] = small.cell?.split(',') ?? [];
  const scale = ['-frames:v', '1', '-vf', `${small.cell ? `crop=${w}:${h}:${x}:${y}:exact=1,` : ''}scale='min(${small.width},iw)':-2`, '-pix_fmt', 'yuvj420p', '-q:v', '3', '-threads', '1'];
  return kindOf(full) === 'video' ? moments(seconds).map((at) => ['-ss', at, '-i', full, ...scale]) : [['-i', full, ...scale]];
}
