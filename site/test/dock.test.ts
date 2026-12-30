/** What the dock under the talk shows: the grid of models and efforts, and who is at work. */
import { describe, expect, it } from 'vitest';
import type { Models } from '../shared/models.ts';
import { lasts, lastWords, nextWords, whoIs, whoseOf } from '../src/talk/panel/work.ts';
import { gridOf, pairWords, takesWords } from '../src/talk/dock/pair.ts';

const of: Models = {
  models: [{ id: 'wren', name: 'Wren', efforts: [] }, { id: 'tern', name: 'Tern', efforts: ['low', 'high'] }, { id: 'gull', name: 'Gull 3', efforts: ['low'], older: true }],
  efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }], now: { model: 'tern', effort: 'high' }, takes: 'now', tooSmall: ['gull'],
};

describe('the grid of models and efforts', () => {
  it('has one cell for each pair that exists, and one over all where there is no effort', () => {
    const [wren, tern, gull] = gridOf(of);
    expect(wren.whole).toMatchObject({ pair: { model: 'wren' }, chosen: false });
    expect(tern.cells.map((c) => c?.chosen)).toEqual([false, true]);
    expect(gull).toMatchObject({ small: true, older: true });
    expect(gull.cells[1]).toBeUndefined();
  });
  it('puts down what was chosen, also while it waits', () => {
    const later = { ...of, waits: { model: 'wren' }, takes: 'after-turn' as const };
    expect(gridOf(later)[0].whole).toMatchObject({ chosen: true, waits: true });
    expect(takesWords(later)).toBe('Holds when this turn ends');
    expect(pairWords(later)).toEqual({ model: 'Wren', effort: '' });
  });
  it('has words while nothing is known', () => {
    expect(pairWords(undefined)).toEqual({ model: 'Model', effort: '' });
    expect(pairWords(undefined, { model: 'Tern', effort: 'high' })).toEqual({ model: 'Tern', effort: 'high' });
  });
});

describe('who is at work', () => {
  it('goes by the leading department, and is a helper without one', () => {
    expect(whoIs({ departments: ['light-and-air', 'sound'] }, { sound: 'Sound' })).toMatchObject({ name: 'Light and air', sign: 'sun', more: 1, all: 'Light and air, Sound' });
    expect(whoIs({ departments: ['ropes'] }, {})).toMatchObject({ name: 'Ropes', letters: 'Ro', sign: undefined });
    expect(whoIs({ departments: [] }, {}).name).toBe('Helper');
  });
  it('says by department who left a program running, and nothing for a bare name', () => {
    const makers = [{ id: 'm1', what: 'The harbour wall', job: 'wall', departments: ['sound'] }];
    const whose = (whose: string, whoseWords = whose) => whoseOf({ whose, whoseWords }, makers, {});
    expect([whose('director', 'the director'), whose('m1', 'The harbour wall'), whose('wall'), whose('', 'a maker'), whose('tilt-2')]).toEqual(['Director', 'Sound', 'Sound', 'A maker', '']);
  });
  it('says how the last time of a plan went', () => {
    const now = new Date(2027, 2, 2, 15, 0).getTime();
    expect(lastWords({ last: { at: now, how: 'again', why: 'The limit was reached' }, next: now + 3600_000 }, now)).toMatch(/^It broke off: The limit was reached\. It comes once more at 4:00/);
    expect(lastWords({ last: { at: now, how: 'failed' } }, now)).toBe('It broke off. It is not tried again.');
    expect(lastWords({}, now)).toBe('');
  });
  it('says how long, and when it comes next', () => {
    const now = new Date(2027, 2, 2, 15, 0).getTime();
    expect([lasts(undefined, now), lasts(now - 10_000, now), lasts(now - 125 * 60_000, now)]).toEqual(['', 'now', '2 h 05']);
    expect(nextWords({ next: now + 3600_000, paused: false }, now)).toBe('4:00\u00a0PM');
    expect(nextWords({ next: now + 18 * 3600_000, paused: false }, now)).toBe('Wed 9:00\u00a0AM');
    expect(nextWords({ next: now, paused: true }, now)).toBe('Paused');
  });
});
