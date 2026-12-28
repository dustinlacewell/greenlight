/** What a choice and its options are called to the patron. Pure. */
import type { Scene } from '../../shared/types.ts';

const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** "Low. The boat lies on its side." is called "Low": the first words of the note the option came with. */
export const optionName = (note: string): string => upper(/^(.*?)\s*(?:[.:;!?](?=\s|$)|$)/s.exec(note.trim())?.[1] ?? '');

/** What the note says after the name: whole sentences, where the option has a name. */
export const optionWords = (note: string): string => upper(note.trim().slice(optionName(note).length).replace(/^\s*[.:;!?]\s*/, '').trim());

/**
 * A choice is called by its scene where it decides the scene: its shot is the only one there that takes time. A study
 * beside the scene's own shot is called by its own name.
 */
export function choiceTitle(shot: string, scene: Scene): string {
  const timed = scene.shots.filter((s) => s.state !== 'dropped' && s.seconds > 0);
  if (timed.length === 1 && timed[0].id === shot) return scene.name;
  return scene.shots.find((s) => s.id === shot)?.name ?? scene.name;
}
