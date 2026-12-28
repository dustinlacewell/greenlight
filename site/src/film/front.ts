/**
 * What a shot opens on, and the picture it is known by everywhere: the newest version they were shown. One rule, so
 * that a tile and the page behind it never show two different things. Pure.
 */
import type { Media, Scene, Shot, State } from '../../shared/types.ts';
import { counts, standing } from './standing.ts';

/** The options of a choice on this shot that they refused whole: no verdict stands on the files, but it was given. */
export const refusedOptions = (film: Pick<State, 'choices'>, shot: string): ReadonlySet<string> =>
  new Set(film.choices.filter((c) => c.thing === shot && c.refused).flatMap((c) => c.options.map((o) => o.media.path)));

/** The newest they were shown; of several shown at one time the better judged. */
function newestShown(media: Media[]): Media | undefined {
  const last = Math.max(...media.map((m) => m.shownAt!));
  return standing(media.filter((m) => m.shownAt === last));
}

/**
 * The newest version shown to them that they did not refuse; all refused, the newest of those. Where nothing was
 * shown: a film they liked, else the crew's pick, else the best there is.
 */
export function opensOn(shot: Shot, answered: ReadonlySet<string> = new Set()): Media | undefined {
  const shown = shot.media.filter((m) => m.shownAt && m.kind !== 'audio');
  // A word on the file itself counts for more than the word on the choice it stood in.
  const good = shown.filter((m) => (m.grade ? m.grade !== 'refused' : !answered.has(m.path)));
  if (shown.length) return newestShown(good.length ? good : shown);
  return standing(shot.media.filter((m) => m.kind === 'video' && (m.grade === 'loved' || m.grade === 'liked')))
    ?? shot.media.find((m) => m.path === shot.pick) ?? shot.best ?? shot.media[0];
}

export const frontOf = (film: Pick<State, 'choices'>, shot: Shot): Media | undefined => opensOn(shot, refusedOptions(film, shot.id));

/** A scene is known by the newest front among its shots; one that was refused stands only where there is no other. */
export function sceneFront(film: Pick<State, 'choices'>, scene: Scene): Media | undefined {
  const fronts = (shots: Shot[]) => shots.flatMap((s) => { const m = frontOf(film, s); return m ? [m] : []; });
  const there = scene.shots.filter((s) => s.state !== 'dropped');
  const good = fronts(there.filter(counts)).filter((m) => m.kind !== 'audio');
  const shown = good.filter((m) => m.shownAt);
  return shown.length ? newestShown(shown) : good[0] ?? scene.best ?? fronts(there)[0];
}
