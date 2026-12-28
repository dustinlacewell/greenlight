/** The numbers beside the names of the places, the same on the desk's bar and the phone's foot. */
import { answerKey } from '../film/came.ts';
import { isUnseen } from '../seen.ts';
import { useHere } from '../things/here.tsx';
import { useQueue } from './judge/JudgePage.tsx';
import type { Place } from './places.ts';

export type Counts = Partial<Record<Place, number>>;

export function useCounts(): Counts {
  const { film, index } = useHere();
  // Answers to their words that have not stood before their eyes yet.
  const news = index.talk('film').filter((e) => e.kind === 'patron' && e.came && isUnseen(answerKey(e), e.came.ts)).length;
  return { judge: useQueue(film, index).length, library: news };
}
