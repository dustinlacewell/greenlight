/** The numbers beside the names of the places, the same on the desk's bar and the phone's foot. */
import { unreadMessages } from '../bell/lead.ts';
import { useNotices } from '../bell/useNotices.ts';
import { useHere } from '../things/here.tsx';
import { useQueue } from './judge/useQueue.ts';
import type { Place } from './places.ts';

export type Counts = Partial<Record<Place, number>>;

export function useCounts(): Counts {
  const { film, index } = useHere();
  const { rows } = useNotices();
  return { judge: useQueue(film, index).length, director: unreadMessages(rows) };
}
