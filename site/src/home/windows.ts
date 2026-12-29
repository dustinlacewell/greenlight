/** The film as a row of windows: one for each scene, as wide as the scene is long, lit where there is film of it. Pure. */
import { filmsOf } from '../../shared/length.ts';
import type { Media, Scene, State } from '../../shared/types.ts';
import { sceneFront } from '../film/front.ts';

export interface Window { id: string; name: string; seconds: number; lit: boolean; picture?: Media }

/** A film they have had, of a shot that was not dropped. */
const filmOf = (scene: Scene): Media | undefined => scene.shots.filter((s) => s.state !== 'dropped').flatMap((s) => filmsOf(s).slice(0, 1))[0];

export const windowsOf = (film: Pick<State, 'choices' | 'sections'>): Window[] => film.sections.flatMap((s) => s.scenes).map((scene) => {
  const made = filmOf(scene);
  const front = sceneFront(film, scene);
  const picture = made && front?.kind !== 'video' ? made : front;
  return { id: scene.id, name: scene.name, seconds: scene.seconds, lit: !!made, ...(picture ? { picture } : {}) };
});
