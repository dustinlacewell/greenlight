/** The cards that wait for the owner's word now: those answered on this page are gone at once. */
import type { State } from '../../../shared/types.ts';
import { answered, box, useBox } from '../../deck/box.ts';
import { cardsOf, inTurn, type Card } from '../../deck/cards.ts';
import type { Index } from '../../film-index.ts';

export const useQueue = (film: State, index: Index): Card[] => {
  useBox();
  return inTurn(cardsOf(film, index), new Set([...answered, ...box.cards()]), []);
};
