/** What the protocol answers, one case at a time: seats, memory, the word of a maker, and what somebody who waits is told. */
import { expect, it } from 'vitest';
import { EMPTY, type Effect, type Event, inTheWay, isIdle, type State, step, type Told, unseen, type Wish } from '../../../core/rules/turns.ts';

const LIMITS = { seats: 2, soft: 10, hard: 14 };
const wish = (ticket: string, more: Partial<Wish> = {}): Wish => ({ ticket, who: ticket, what: 'a still', behind: false, came: 0, gave: [], ...more });

/** A broker that hears one thing after another. A turn it writes down is at once on the page. */
function broker(from: Partial<Event & { is: 'begins' }> = {}) {
  let state: State = EMPTY;
  const effects: Effect[] = [];
  const hear = (event: Event): void => {
    const next = step(state, event);
    state = next.state;
    effects.push(...next.effects);
    for (const e of next.effects) if (e.do === 'take') hear({ is: 'taken', at: event.at, ticket: e.turn.ticket });
  };
  hear({ is: 'begins', at: 0, seats: [], rooms: [], log: [], limits: LIMITS, grace: 0, ...from });
  const told = (door: number): Told[] => effects.flatMap((e) => (e.do === 'tell' && e.door === door ? [e.told] : []));
  return { hear, told, last: (door: number) => told(door).at(-1), comes: (door: number, sender?: number) => hear({ is: 'comes', at: 0, door, program: { process: door }, sender: sender ? { process: sender } : undefined }), get state() { return state; }, effects };
}

it('the last seat is kept for short turns', () => {
  const b = broker();
  for (const door of [1, 2, 3]) b.comes(door);
  b.hear({ is: 'sits', at: 1, door: 1, wish: wish('long') });
  b.hear({ is: 'sits', at: 2, door: 2, wish: wish('longer', { came: 2 }) });
  b.hear({ is: 'sits', at: 3, door: 3, wish: wish('short', { came: 3, said: '5' }) });
  expect([b.last(1), b.last(2), b.last(3)]).toEqual([{ seat: true }, undefined, { seat: true }]);
  b.hear({ is: 'tick', at: 4 });
  expect(b.last(2)).toEqual({ turn: 'wait', say: 'waiting for one of 2 seats' });
  b.hear({ is: 'closes', at: 5, door: 1 });
  expect(b.last(2)).not.toEqual({ seat: true });
  b.hear({ is: 'dead', at: 6, program: { process: 1 } });
  expect(b.last(2)).toEqual({ seat: true });
});

it('one program alone may go into the reserve of the memory, and gives it back', () => {
  const b = broker();
  const asks = (door: number, bytes: number) => { b.hear({ is: 'room', at: 1, door, bytes }); return b.last(door); };
  for (const door of [1, 2, 3]) b.comes(door);
  expect([asks(1, 6), asks(2, 6), asks(3, 1)]).toEqual([{ room: true }, { room: true }, { room: false }]);
  expect([asks(2, 2), asks(3, 1)]).toEqual([{ room: true }, { room: true }]);
});

it('a word that was broken does not count, and it is said', () => {
  const held = { who: 'light', what: 'a still', began: 0, waited: 0, held: 200, end: 'done', broken: true };
  const b = broker({ log: [held] });
  b.comes(1); b.comes(2);
  b.hear({ is: 'asks', at: 1, door: 1, wish: wish('first') });
  b.hear({ is: 'asks', at: 1, door: 2, wish: wish('second', { who: 'light', said: '5' }) });
  expect(b.last(2)).toEqual({ turn: 'wait', say: '5 seconds does not count now: light held far longer than they said, within their last 7 turns' });
  expect(b.state.waiting[0].guess).toBe(200);
});

it('whose sender is gone is told so while it waits, and between two launches', () => {
  const b = broker();
  b.comes(1, 9); b.comes(2, 9);
  b.hear({ is: 'asks', at: 1, door: 1, wish: wish('one') });
  b.hear({ is: 'asks', at: 1, door: 2, wish: wish('two') });
  expect(unseen(b.state)).toEqual([{ process: 9 }]);
  b.hear({ is: 'dead', at: 2, program: { process: 9 } });
  expect(b.last(2)).toEqual({ turn: 'over' });
  b.hear({ is: 'wonders', at: 3, door: 1, ticket: 'one' });
  expect(b.last(1)).toEqual({ ours: true, give: [], waits: false, over: true });
});

it('the line stays shut while nobody can tell whether the holder lives, and says so', () => {
  const turn = { ...wish('old'), said: undefined, guess: 5, is: 'going' as const, since: -50, programs: [{ process: 7 }], within: [] };
  const b = broker({ turn });
  b.comes(1);
  b.hear({ is: 'asks', at: 1, door: 1, wish: wish('new') });
  expect(inTheWay(b.state, 'new')).toBe('waiting for old: a still');
  b.hear({ is: 'looked', at: 2, program: { process: 7 }, sure: false });
  expect(inTheWay(b.state, 'new')).toBe('waiting: nobody can tell whether the program of old still runs (process 7), so the line stays shut');
  expect(b.last(1)).toBeUndefined();
  b.hear({ is: 'dead', at: 3, program: { process: 7 } });
  expect(b.last(1)).toEqual({ turn: 'yours', inside: false, since: 3 });
});

it('a number that is used again is another program', () => {
  const turn = { ...wish('old'), said: undefined, guess: 5, is: 'going' as const, since: -50, programs: [{ process: 7, began: 'monday' }], within: [] };
  const b = broker({ turn });
  b.hear({ is: 'comes', at: 0, door: 1, program: { process: 7, began: 'tuesday' } });
  b.hear({ is: 'mine', at: 0, door: 1, ticket: 'old' });
  expect(b.last(1)).toEqual({ turn: 'no' });
  expect(unseen(b.state)).toEqual([{ process: 7, began: 'monday' }]);
});

it('what stands outside, or can not be read, shuts the line', () => {
  const b = broker({ outside: 'a program outside this line has made card.lock. We never take that away', shut: 'the page of the line can not be read' });
  b.comes(1);
  b.hear({ is: 'asks', at: 1, door: 1, wish: wish('one') });
  expect(inTheWay(b.state, 'one')).toBe('waiting: the page of the line can not be read');
  expect(b.last(1)).toBeUndefined();
  expect(isIdle(b.state)).toBe(false);
});

it('a job that begins inside a turn, and what a job leaves running, keep the line shut', () => {
  const b = broker();
  for (const door of [1, 2, 3, 4]) b.comes(door);
  b.hear({ is: 'asks', at: 1, door: 1, wish: wish('outer') });
  b.hear({ is: 'asks', at: 1, door: 2, wish: wish('inner'), inside: 'outer' });
  b.hear({ is: 'done', at: 2, door: 1, ticket: 'outer', end: 'done' });
  b.hear({ is: 'asks', at: 3, door: 3, wish: wish('its keeper'), inside: 'inner' });
  expect(b.last(3)).toEqual({ turn: 'yours', inside: true, since: 1 });
  b.hear({ is: 'names', at: 3, door: 3, ticket: 'its keeper', program: { process: 30 } });
  b.hear({ is: 'names', at: 4, door: 3, ticket: 'its keeper', program: { process: 31 }, stays: true });
  for (const [door, ticket] of [[2, 'inner'], [3, 'its keeper']] as const) b.hear({ is: 'done', at: 5, door, ticket, end: 'done' });
  b.hear({ is: 'asks', at: 6, door: 4, wish: wish('next') });
  expect(inTheWay(b.state, 'next')).toBe('waiting: the turn of outer is over, but a program that it started still runs (its keeper)');
  b.hear({ is: 'dead', at: 7, program: { process: 31 } });
  expect(b.last(4)).toEqual({ turn: 'yours', inside: false, since: 7 });
});
