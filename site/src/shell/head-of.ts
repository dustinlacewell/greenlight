/** What the head of a page on a phone says: its name, a line under it, and where that line leads. */
import { headLength } from '../../shared/length.ts';
import type { Media, State } from '../../shared/types.ts';
import { production } from '../production.ts';
import type { Route } from '../route.ts';

interface Named { title: string; line?: string; to?: string; back: boolean }

/** A shot is named with its scene and the length of the film on screen. Pure. */
export function headOf(film: State, route: Route, onScreen?: Media): Named {
  const scenes = film.sections.flatMap((s) => s.scenes);
  const home = scenes.find((c) => c.shots.some((s) => s.id === route.id));
  const shot = home?.shots.find((s) => s.id === route.id);
  if (home && shot) return { title: shot.name, line: [home.name, headLength(shot, onScreen)].filter(Boolean).join(' · '), to: `/scene/${encodeURIComponent(home.id)}`, back: true };
  return { title: film.title || production.name, back: true };
}
