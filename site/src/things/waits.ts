/** What waits for their word, and the way to its card in Judge. */
import type { Card } from '../deck/cards.ts';
import { cardAddress } from '../desk/judge/address.ts';
import { useQueue } from '../desk/judge/useQueue.ts';
import { makingOf, waitsOf, type Marked } from '../desk/standing.ts';
import { go } from '../route.ts';
import { cardWith } from './file-facts.ts';
import { useHere } from './here.tsx';

/** The cards that lie in Judge now. */
export function useCards(): Card[] {
  const { film, index } = useHere();
  return useQueue(film, index);
}

/** The key of the card it waits on. */
export const useWaits = (file: string): string | undefined => cardWith(file, useCards())?.key;

/** What a shot or a scene needs to know to say how it stands. */
export const useMarked = (): Marked => ({ waits: waitsOf(useCards()), making: makingOf(useHere().film) });

/** Opens its card. */
export const useToCard = (card?: string): (() => void) | undefined => (card ? () => go(cardAddress(card)) : undefined);
