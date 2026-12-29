/** The numbers beside the names of the places, the same on the desk's bar and the phone's foot. */
import { useHere } from '../things/here.tsx';
import { useQueue } from './judge/useQueue.ts';
import type { Place } from './places.ts';

export type Counts = Partial<Record<Place, number>>;

export function useCounts(): Counts {
  const { film, index } = useHere();
  return { judge: useQueue(film, index).length };
}
