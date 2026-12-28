/**
 * The film's time and the phone's list of scenes, one on the other. A scene's row stands for the scene's time, however
 * tall it is: a picture is tall and an empty band thin. Pure.
 */
import type { Scene, Shot } from '../../../shared/types.ts';
import { stillMade } from '../standing.ts';

/** A scene's row: where it stands in the list, and the time of the film it stands for. */
export interface Row { top: number; height: number; start: number; seconds: number }

/** A shot that has something to look at. An idea or a planned shot has not. */
const isMade = (s: Shot) => !!s.best && s.state !== 'dropped' && s.state !== 'planned' && s.state !== 'concept' && stillMade(s);

/** A scene with a picture to show stands tall in the list; how much of it is made says shared/length.ts. */
export const begun = (scene: Scene): boolean => scene.shots.some(isMade);

/** Each scene with the second of the film it starts at. */
export function starts(scenes: Scene[]): { scene: Scene; start: number }[] {
  let at = 0;
  return scenes.map((scene) => {
    const start = at;
    at += scene.seconds;
    return { scene, start };
  });
}

/** The second of the film that stands at this height of the list. Between two rows: where the upper one ends. */
export function timeAt(rows: Row[], y: number): number {
  let time = rows[0]?.start ?? 0;
  for (const r of rows) {
    if (y < r.top) break;
    time = r.start + r.seconds * Math.min(1, r.height ? (y - r.top) / r.height : 1);
  }
  return time;
}

/** How far to scroll so that this second is in the middle of what is in sight. `max`: as far as the list goes. */
export function scrollFor(rows: Row[], view: number, max: number, time: number): number {
  let low = 0;
  let high = Math.max(0, max);
  for (let i = 0; i < 24; i++) {
    const s = (low + high) / 2;
    if ((timeAt(rows, s) + timeAt(rows, s + view)) / 2 < time) low = s;
    else high = s;
  }
  return (low + high) / 2;
}
