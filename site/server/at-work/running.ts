/** What runs beside the director and its makers, and in the line of the card, in plain words. Pure. */
import type { Maker, Runs } from '../../shared/at-work.ts';
import type { AtWork } from '../../shared/director.ts';
import type { StepWhole } from '../../shared/steps.ts';
import type { Ticket } from '../model/line-order.ts';

const DIRECTOR = { whose: 'director', whoseWords: 'the director' };

/** Its words are the maker's or the director's own for it, or the command itself. `output`: since when its output is there. */
export function commandNow(one: AtWork, step: StepWhole | undefined, makers: Maker[], output?: number): Runs {
  const maker = one.by && makers.find((m) => m.id === one.by);
  const since = step?.began ?? output ?? one.since;
  return {
    id: one.id, kind: 'command', what: one.what, state: 'works', ...(since ? { since } : {}),
    ...(maker ? { whose: maker.id, whoseWords: maker.what } : step ? DIRECTOR : { whose: '', whoseWords: 'a maker' }), output: output !== undefined, stops: true,
  };
}
/** The first who draws has its turn, the others wait. */
export function cardNow(one: Ticket, makers: Maker[]): Runs {
  const maker = makers.find((m) => m.job === one.who);
  return {
    id: `card-${one.key}`, kind: 'card', what: one.what || one.who, state: one.since ? 'works' : 'waits', since: Math.round(one.since ?? one.came),
    whose: maker?.id ?? one.who, whoseWords: maker?.what ?? one.who, output: false, stops: false,
  };
}
