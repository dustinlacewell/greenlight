/** An agent that was called to a room speaks there as itself. The site puts the place and its names into its shell. */
import { Refused } from '../core/refused.ts';
import type { Desk } from './command.ts';

/** The place whose room it was called to. */
export const ROOM = 'GREENLIGHT_ROOM';
/** Its department and its job, with a blank between them. */
const ME = 'GREENLIGHT_ROOM_ME';

/** The words of the owner and the director wake the others at once: nobody else may write them. */
export function asItself({ env, production: { settings } }: Pick<Desk, 'env' | 'production'>, who: string): void {
  if (!env[ROOM]) return;
  const mine = (env[ME] ?? '').split(' ').filter(Boolean);
  const lead = ['director', 'patron', settings.patron.toLowerCase()].includes(who.toLowerCase());
  if (lead || (mine.length && !mine.includes(who))) throw new Refused(`You are ${mine[0] ?? 'one of a crew'} in the room of ${env[ROOM]}, and speak only as yourself, not as ${who}.`);
}
