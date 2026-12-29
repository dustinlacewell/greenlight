/**
 * The owner's order laid out in time: where each scene and each clip starts, how long the film runs, and which clip
 * and which second is at a time. A clip is as long as its film, or as it was trimmed. Pure.
 */
import type { Cut, CutClip, CutScene } from './cut.ts';
import { filmIn, lovedFiles, takeOf } from './takes.ts';
import type { Heart, Media, Scene, Shot } from './types.ts';

/**
 * A clip in its place. `film`: none where nothing was filmed or the file is gone: an empty place, that takes no time.
 * `from`: the second of the film it begins at. `start`: the second of the whole it begins at.
 */
export interface Laid { clip: CutClip; scene: string; shot: Shot; film?: Media; from: number; start: number; seconds: number }
export interface Stretch { scene: CutScene; clips: Laid[]; start: number; seconds: number }
export interface FilmTime {
  scenes: Stretch[];
  /** the running time */
  seconds: number;
  /** the length of a film is not read yet: until then the times are too short */
  unsure: boolean;
}

/** The shots there are, by their ids. One that was dropped is not there. */
const shotsById = (list: Scene[]): Map<string, Shot> =>
  new Map(list.flatMap((c) => c.shots).filter((s) => s.state !== 'dropped').map((s) => [s.id, s]));

/** The part of the film that is seen. A trim that lies outside a film that has become shorter counts for nothing. */
function part({ from = 0, to }: CutClip, film?: Media): { from: number; seconds: number } {
  if (!film) return { from: 0, seconds: 0 };
  const whole = film.seconds ?? to ?? 0;
  const end = Math.min(to ?? whole, whole);
  return end > from ? { from, seconds: end - from } : { from: 0, seconds: whole };
}

/** `list`: the crew's scenes, that hold the shots. */
export function filmTime(cut: Cut, list: Scene[], hearts: Heart[] = []): FilmTime {
  const [shots, loved] = [shotsById(list), lovedFiles(hearts)];
  let at = 0;
  const lay = (clip: CutClip, scene: string): Laid[] => {
    const shot = shots.get(clip.shot);
    if (!shot) return [];
    const film = clip.file ? filmIn(shot, clip.file) : takeOf(shot, cut.stands, loved);
    const laid = { clip, scene, shot, film, start: at, ...part(clip, film) };
    at += laid.seconds;
    return [laid];
  };
  const scenes = cut.scenes.map((scene): Stretch => {
    const start = at;
    const clips = scene.clips.flatMap((clip) => lay(clip, scene.id));
    return { scene, clips, start, seconds: at - start };
  });
  return { scenes, seconds: at, unsure: scenes.some((s) => s.clips.some((c) => c.film && !c.seconds)) };
}

export const clipsOf = (film: FilmTime): Laid[] => film.scenes.flatMap((s) => s.clips);

/** Every shot there is, in the order of the crew's list, and how many clips of it lie in the film. */
export function library(cut: Cut, list: Scene[]): { shot: Shot; clips: number }[] {
  const all = cut.scenes.flatMap((s) => s.clips);
  return [...shotsById(list).values()].map((shot) => ({ shot, clips: all.filter((c) => c.shot === shot.id).length }));
}

/** `second`: of the clip's film. */
export interface Moment { laid: Laid; second: number }
/**
 * What is seen at a time of the film. Where one clip ends the next is seen; before the start the first frame, after the
 * end the last. Nothing for a film that takes no time.
 */
export function momentAt(film: FilmTime, time: number): Moment | undefined {
  const clips = clipsOf(film).filter((c) => c.seconds > 0);
  const laid = clips.find((c) => time < c.start + c.seconds) ?? clips[clips.length - 1];
  return laid && { laid, second: laid.from + Math.min(laid.seconds, Math.max(0, time - laid.start)) };
}
