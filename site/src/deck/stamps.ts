/** What stands on the pictures of a film shown as moments of itself, and from which second each one plays. Pure. */
import { length } from '../ui/format.ts';

/** Where in the film each of the three moments is. */
const AT = [1 / 6, 1 / 2, 5 / 6];

export interface Stamp { which: number; from: number; text?: string; label: string }

/**
 * One picture stands for the whole film: it wears the film's length and plays from the start. Of two or three, each
 * says from where it plays. `seconds`: missing while the film is not yet read.
 */
export function stampsOf(shown: number[], seconds = 0): Stamp[] {
  const alone = shown.length === 1;
  return shown.map((which) => {
    const from = alone ? 0 : Math.floor(seconds * AT[which]);
    const text = !seconds ? undefined : alone ? length(seconds) : `from ${length(from)}`;
    return { which, from, text, label: alone ? `Play the film${text ? `, ${text}` : ''}` : `Play from ${length(from)}` };
  });
}
