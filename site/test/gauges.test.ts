import { describe, expect, it } from 'vitest';
import { ofWeek } from '../src/allowance/gauges.ts';
import { BAND, standingOf, standingWords } from '../src/allowance/standing.ts';

describe('how what is used stands to an even pace', () => {
  it('is on it as far as the band, on both sides', () => {
    for (const by of [-BAND, 0, BAND]) expect(standingOf({ used: 40 + by, even: 40 })).toBe('on');
  });
  it('is under or over it from there on', () => {
    expect(standingOf({ used: 40 - BAND - .1, even: 40 })).toBe('under');
    expect(standingOf({ used: 40 + BAND + .1, even: 40 })).toBe('over');
  });
  it('says it in words too', () => expect(standingWords({ used: 20, even: 10 })).toBe('Over pace: 20 % used, 10 % would be even'));
  it('has no colour while nothing is known', () => expect(ofWeek(undefined, 0).pace).toBeUndefined());
});
