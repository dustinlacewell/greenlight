/**
 * How long a shot is, said one way on every page: a film by its own length, a plan as a plan ("about 1:15"), and
 * never "0:00". What is made of the film is the sum of the same films. Pure.
 */
import type { Media, Scene, Shot } from './types.ts';

const two = (n: number) => String(n).padStart(2, '0');
/** "1:00". Rounded first, so that 59.96 seconds is no "0:60". */
export function length(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${two(whole % 60)}`;
}

const rank = (m: Media) => (m.grade === 'loved' ? 0 : m.grade === 'liked' ? 1 : 2);
const at = (m: Media) => m.shownAt ?? m.mtime;
/** A film they have had before them: loved, liked, or shown and not refused. A maker's own trial is never one. */
const theirs = (m: Media) => m.kind === 'video' && (m.grade === 'loved' || m.grade === 'liked' || (!!m.shownAt && m.grade !== 'refused'));

/** The films of a shot that they have had. Loved, then liked, then the newest not refused. */
export const filmsOf = (shot: Shot): Media[] => shot.media.filter(theirs).sort((a, b) => rank(a) - rank(b) || at(b) - at(a));

const ofFilm = (m?: Media): string => (m?.kind === 'video' && m.seconds ? length(m.seconds) : '');
/** The length it is meant to have. Empty where none was planned. */
export const planned = (shot: Pick<Shot, 'seconds'>): string => (Math.round(shot.seconds) > 0 ? `about ${length(shot.seconds)}` : '');

/** In the head of a shot's page: the length of the film on screen, nothing for a still, the plan where nothing is on screen. */
export const headLength = (shot: Pick<Shot, 'seconds'>, onScreen?: Media): string => (onScreen ? ofFilm(onScreen) : planned(shot));

/** In a list: the film it is known by, else a film of it they have had, else the plan. `front`: the picture it is known by. */
export const listLength = (shot: Shot, front?: Media): string => ofFilm(front) || ofFilm(filmsOf(shot)[0]) || planned(shot);

/** Seconds of film there are to watch: the one film of each shot that "Play what there is" plays. One film in two shots counts once. */
export function madeSeconds(scenes: Pick<Scene, 'shots'>[]): number {
  const films = scenes.flatMap((c) => c.shots).filter((s) => s.state !== 'dropped').flatMap((s) => filmsOf(s).slice(0, 1));
  return [...new Map(films.map((m) => [m.path, m.seconds ?? 0])).values()].reduce((n, s) => n + s, 0);
}
