/** Only a card that lies in Judge may say that something needs their word: one name for it on the server and on the pages. */
import { expect, it } from 'vitest';
import type { EffortRow } from '../shared/effort.ts';
import type { State } from '../shared/types.ts';
import { askKey, waitKey } from '../shared/waits.ts';
import { cardsOf } from '../src/deck/cards.ts';
import { indexOf } from '../src/film-index.ts';
import { NO_FILM } from '../src/no-film.ts';
import { standing } from '../src/now/standing.ts';

const row = (more: Partial<EffortRow>): EffortRow => ({ id: 'a', name: 'A', state: 'you', now: '', hands: [], waits: [], has: { media: 0, talk: 0, words: 0 }, ...more } as EffortRow);

it('what the page of efforts says of itself never makes something wait', () => {
  expect(standing(row({}), new Set(['showing:other.png:1'])).state).toBe('paused');
  expect(standing(row({ hands: [{ who: 'Maker' }] as EffortRow['hands'] }), new Set()).state).toBe('working');
  expect(standing(row({ state: 'next' }), new Set()).state).toBe('next');
});
it('a card in Judge does, also where the page of efforts says nothing of it, until it is answered', () => {
  const working = row({ state: 'working', waits: ['showing:a.png:1', 'question:q'] });
  expect(standing(working, new Set(['question:q']))).toMatchObject({ state: 'you', waits: ['question:q'] });
  expect(standing(working, new Set())).toMatchObject({ state: 'working', waits: [] });
});
it('the cards have the names the server gives', () => {
  const film: State = { ...NO_FILM, waiting: [{ type: 'showing', thing: 'film', file: 'a.png', ts: 5 } as State['waiting'][number]], asks: [{ id: 'q', ts: 6, words: 'Which?', about: 'film' } as unknown as State['asks'][number]] };
  const keys = cardsOf(film, indexOf(film)).map((c) => c.key);
  expect(keys).toEqual(expect.arrayContaining([waitKey(film.waiting[0]), askKey(film.asks[0])]));
});
