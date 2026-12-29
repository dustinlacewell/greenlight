/** The films that stand on the page now, so that a comment written beside one can take the second it stands at. */
import type { Playback } from './playback.ts';

const films = new Map<string, Playback>();
export const onScreen = (file: string, film: Playback) => void films.set(file, film);
export const offScreen = (file: string) => void films.delete(file);

/** The very start of a film is no moment they chose. */
export function secondOn(file?: string): number | undefined {
  const second = file ? films.get(file)?.time() : undefined;
  return second !== undefined && second > 0.4 ? second : undefined;
}
/** To this second, where that film is on the page. */
export function seekOn(file: string, second: number): boolean {
  const film = films.get(file);
  film?.seek(second);
  return !!film;
}
