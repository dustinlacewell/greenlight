/** How what is used stands to an even pace. Pure; whoever shows the five hours or the week asks here, for the colour and for the words. */
import type { Pace } from '../../../core/rules/pace.ts';

export type Standing = 'on' | 'under' | 'over';
/** So many points off the even pace, either way, are still on it. */
export const BAND = 5;
type Of = Pick<Pace, 'used' | 'even'>;
export function standingOf({ used, even }: Of): Standing {
  return used - even > BAND ? 'over' : even - used > BAND ? 'under' : 'on';
}
const WORDS: Record<Standing, string> = { on: 'On pace', under: 'Under pace', over: 'Over pace' };
/** "Over pace: 20 % used, 10 % would be even" */
export const standingWords = (of: Of): string => `${WORDS[standingOf(of)]}: ${Math.round(of.used)} % used, ${Math.round(of.even)} % would be even`;
