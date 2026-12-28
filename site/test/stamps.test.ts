/** The stamp on a film's picture: the whole length on one picture, "from" on each of several. */
import { describe, expect, it } from 'vitest';
import { stampsOf } from '../src/deck/stamps.ts';
import { length } from '../src/ui/format.ts';

describe('the stamp on a film', () => {
  it('one picture: the length of the film, and it plays from the start', () => {
    expect(stampsOf([1], 60)).toEqual([{ which: 1, from: 0, text: '1:00', label: 'Play the film, 1:00' }]);
    expect(stampsOf([1], 59.96)[0].text).toBe('1:00');
  });
  it('two or three: each says from where it plays, and plays from there', () => {
    expect(stampsOf([0, 2], 60).map((s) => [s.from, s.text])).toEqual([[10, 'from 0:10'], [50, 'from 0:50']]);
    expect(stampsOf([0, 1, 2], 60).map((s) => s.text)).toEqual(['from 0:10', 'from 0:30', 'from 0:50']);
  });
  it('a film not yet read wears nothing', () => expect(stampsOf([1])[0]).toEqual({ which: 1, from: 0, text: undefined, label: 'Play the film' }));
  it('a length never reads 0:60', () => expect([length(59.96), length(125)]).toEqual(['1:00', '2:05']));
});
