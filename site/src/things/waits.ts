/** What waits for their word, and the way to its card in Judge. */
import { answered, box, useBox, wanted } from '../deck/box.ts';
import { cardsOf, inTurn, type Card } from '../deck/cards.ts';
import { makingOf, waitsOf, type Marked } from '../desk/standing.ts';
import { address, go } from '../route.ts';
import { usePhone } from '../ui/useNarrow.ts';
import { cardWith } from './file-facts.ts';
import { useHere } from './here.tsx';
import { pageOf } from './thing.ts';

/** The cards that lie in Judge now. */
export function useCards(): Card[] {
  const { film, index } = useHere();
  useBox();
  return inTurn(cardsOf(film, index), new Set([...answered, ...box.cards()]), []);
}

/** The key of the card it waits on. */
export const useWaits = (file: string): string | undefined => cardWith(file, useCards())?.key;

/** What a shot or a scene needs to know to say how it stands. */
export const useMarked = (): Marked => ({ waits: waitsOf(useCards()), making: makingOf(useHere().film) });

/** Opens its card; nothing where the card is what they came from. */
export function useToCard(card?: string): (() => void) | undefined {
  const phone = usePhone();
  if (!card) return undefined;
  if (!phone) return () => go(`/judge?at=${encodeURIComponent(card)}`);
  if (pageOf(address()) === '/judge') return undefined;
  return () => { wanted.card = card; go('/judge'); };
}

