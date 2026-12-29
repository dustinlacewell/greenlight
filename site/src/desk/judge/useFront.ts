/** The thing in front of the owner, by what the address names, what stood there, and what waits. */
import { useRef } from 'react';
import type { Choice, State } from '../../../shared/types.ts';
import { waitKey } from '../../../shared/waits.ts';
import { choiceOf, type Card } from '../../deck/cards.ts';
import type { Index } from '../../film-index.ts';
import { go, type Route } from '../../route.ts';
import { cardAddress } from './address.ts';
import { fileOf, frontOf, nextOf, type Front, type Held } from './front.ts';

/** `judged`: the file judged last. */
export function useFront(film: State, index: Index, route: Route, left: Card[], judged?: string): Front & { offer?: Choice; next: () => void } {
  const file = route.query.get('f') ?? undefined;
  const chosen = route.view === 'choose' ? film.choices.find((c) => c.thing === route.id) : undefined;
  const asked = { file, card: route.query.get('at') ?? undefined, choice: chosen && choiceOf(chosen, index) };
  const held = useRef<Held>({});
  const front = frontOf(left, asked, held.current, judged);
  // What is opened again for a look does not take the place of what stood there.
  if (!file && !chosen) held.current = front.card ? { card: front.card.key, file: fileOf(front.card) } : { file: front.file };
  const { card } = front;
  return {
    ...front, offer: card?.type === 'choice' ? film.choices.find((c) => waitKey({ type: 'choice', ...c }) === card.key) : undefined,
    next: () => {
      const to = nextOf(left, card?.key);
      held.current = {};
      go(to ? cardAddress(to) : '/judge', true);
    },
  };
}
