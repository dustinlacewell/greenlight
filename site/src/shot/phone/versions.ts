/** The versions of a shot. Pure. */
import type { Media, Shot } from '../../../shared/types.ts';
import { byGrade } from '../../film/standing.ts';

const newest = (list: Media[]) => [...list].sort((a, b) => (b.shownAt ?? b.mtime) - (a.shownAt ?? a.mtime) || byGrade(a, b));

/** `theirs`: what they have had before them or judged, newest first, and of one showing the better judged first. `rest`: all the makers' other pictures and films. */
export function versions(shot: Shot): { theirs: Media[]; rest: Media[] } {
  const had = (m: Media) => !!m.shownAt || !!m.grade || m.path === shot.pick;
  const theirs = newest(shot.media.filter(had));
  if (theirs.length === 0 && shot.best) theirs.push(shot.best);
  return { theirs, rest: newest(shot.media.filter((m) => !theirs.includes(m) && m.kind !== 'audio')) };
}
