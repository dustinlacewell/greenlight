/** The film so far, as it is played: the owner's order where they have made one, else the best film of each shot in the crew's order. Pure. */
import type { SavedCut } from '../../shared/cut.ts';
import { clipsOf, filmTime } from '../../shared/film-time.ts';
import { starts } from '../../shared/place.ts';
import { filmsOf } from '../../shared/length.ts';
import type { Heart, Media, Scene, Shot, State } from '../../shared/types.ts';

/** `part`: the seconds of the film that are played, where it was trimmed. */
export interface Clip { shot: Shot; domain: string; media: Media; part?: { from: number; to: number } }
/** `held`: a better film of some shot, or one the owner put there, can't be played where they are. */
export interface Reel { clips: Clip[]; held: boolean }
type Playable = (m: Media) => boolean;

/** Seconds of all of them together; nothing until each one's length is known. */
export function secondsOf({ clips }: Reel): number | undefined {
  const lengths = clips.map((c) => (c.part ? c.part.to - c.part.from : c.media.seconds));
  return lengths.every((n) => n) ? lengths.reduce<number>((all, n) => all + n!, 0) : undefined;
}

/** The film as its owner put it together, where they have; an empty place is passed over. */
function inTheOwnersOrder(scenes: Scene[], cut: SavedCut, hearts: Heart[], playable: Playable): Reel {
  const domains = new Map(scenes.flatMap((c) => c.shots.map((s) => [s.id, c.domain])));
  const placed = clipsOf(filmTime(cut, scenes, hearts)).flatMap(({ clip, shot, film, from, seconds }): Clip[] => {
    if (!film) return [];
    const trimmed = clip.from !== undefined || clip.to !== undefined;
    return [{ shot, domain: domains.get(shot.id)!, media: film, ...(trimmed && seconds ? { part: { from, to: from + seconds } } : {}) }];
  });
  const clips = placed.filter((c) => playable(c.media));
  return { clips, held: clips.length < placed.length };
}

/** What "Play the film" plays: the owner's order as soon as its file is there, else what the crew's list gives. */
export const reelOf = ({ cut, hearts }: Pick<State, 'cut' | 'hearts'>, scenes: Scene[], playable: Playable = () => true): Reel =>
  (cut.stamp ? inTheOwnersOrder(scenes, cut, hearts, playable) : inTheCrewsOrder(scenes, playable));

function inTheCrewsOrder(scenes: Scene[], playable: Playable): Reel {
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
