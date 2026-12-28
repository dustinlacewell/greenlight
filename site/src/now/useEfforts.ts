/** Every effort, asked again every few seconds. Whether one needs their word is told by the cards in Judge, here as there. */
import type { EffortRow } from '../../shared/effort.ts';
import { useHere } from '../things/here.tsx';
import { standing } from './standing.ts';
import { useCards } from '../things/waits.ts';
import { useAsked } from '../ui/useAsked.ts';

export function useEfforts(): { efforts?: EffortRow[]; lost: boolean } {
  const { got, lost } = useAsked<{ efforts: EffortRow[] }>('/api/efforts', { every: 5000, again: useHere().film });
  const open = new Set(useCards().map((c) => c.key));
  return { efforts: got?.efforts.map((row) => standing(row, open)), lost };
}
