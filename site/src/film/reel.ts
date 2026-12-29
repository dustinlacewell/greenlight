/** The film so far: the best film of each shot that has one, in the film's order. Pure. */
import { starts } from '../../shared/place.ts';
import { filmsOf } from '../../shared/length.ts';
import type { Media, Scene, Shot } from '../../shared/types.ts';

export interface Clip { shot: Shot; domain: string; media: Media }
/** `held`: a better film of some shot can't be played where they are. */
export interface Reel { clips: Clip[]; held: boolean }

/** Seconds of all of them together; nothing until each one's length is known. */
export const secondsOf = (reel: Reel): number | undefined =>
  (reel.clips.every((c) => c.media.seconds) ? reel.clips.reduce((n, c) => n + c.media.seconds!, 0) : undefined);

export function reelOf(scenes: Scene[], playable: (m: Media) => boolean = () => true): Reel {
  let held = false;
  const clips = scenes.flatMap((scene) => starts(scene.shots.filter((s) => s.state !== 'dropped'))
    .sort((a, b) => a.start - b.start)
    .flatMap(({ shot }): Clip[] => {
      const films = filmsOf(shot);
      const media = films.find(playable);
      if (media !== films[0]) held = true;
      return media ? [{ shot, domain: scene.domain, media }] : [];
    }));
  return { clips: clips.filter((c, i) => clips.findIndex((o) => o.media.path === c.media.path) === i), held };
}
