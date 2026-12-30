/** The week's tokens against an even pace, and how often it is asked for. */
import { describe, expect, it } from 'vitest';
import { allowance } from '../server/allowance/allowance.ts';
import { allowanceIn } from '../server/allowance/ask.ts';
import { FIVE_HOURS, forecastOf, paceOf } from '../../core/rules/pace.ts';
import { paceTitle, paceWords } from '../src/allowance/words.ts';

const DAY = 24 * 3600_000;
const resets = Date.UTC(2027, 2, 8);

describe('the pace', () => {
  const at = (used: number, daysLeft: number) => paceOf({ used, resets }, resets - daysLeft * DAY);
  it('is measured from the last reset to the next', () => {
    expect(at(50, 3.5)).toEqual({ used: 50, even: 50, by: 0 });
    expect([at(60, 3.5)?.by, at(30.4, 3.5)?.by]).toEqual([10, -20]);
    expect([at(60, 0), at(60, -1), at(60, 8)]).toEqual([undefined, undefined, undefined]);
  });
  it('is measured over five hours the same way', () => expect(paceOf({ used: 70, resets }, resets - FIVE_HOURS / 2, FIVE_HOURS)).toEqual({ used: 70, even: 50, by: 20 }));
  it('is told in plain words', () => {
    expect([10, -20, 0].map((by) => Object.values(paceWords({ by })).join(' '))).toEqual(['10\u00a0% ahead', '20\u00a0% behind', 'On pace']);
    expect(paceTitle({ used: 30.4, even: 50, by: -20 }, 'Monday')).toBe("20 % behind an even pace: 30 % of the week's tokens is used, an even pace would be at 50 %. Resets Monday.");
  });
});
describe('the forecast of the five hours', () => {
  const at = (used: number, gone: number) => forecastOf({ used, resets }, resets - FIVE_HOURS + gone * 60_000);
  it('says when all is used, and whether that is before the reset', () => {
    expect(at(80, 200)).toEqual({ minutes: 50, before: true });
    expect(at(50, 200)).toEqual({ minutes: 200, before: false });
    expect(at(100, 5)).toEqual({ minutes: 0, before: true });
  });
  it('is not made in the first 20 minutes, from nothing, or for hours that are over', () => expect([at(30, 19), at(0, 100), at(50, 300), at(50, -1)]).toEqual(Array(4).fill(undefined)));
});
describe('what Claude Code answers', () => {
  it('is read with care', () => {
    const week = { utilization: 61, utilization_precise: 60.2, resets_at: '2027-03-08T00:00:00+00:00' };
    expect(allowanceIn({ rate_limits: { seven_day: week } })).toEqual({ used: 60.2, resets });
    expect(allowanceIn({ rate_limits: { seven_day: { ...week, utilization_precise: null } } })).toEqual({ used: 61, resets });
    const five = { utilization: 12, resets_at: '2027-03-07T21:00:00+00:00' };
    expect(allowanceIn({ rate_limits: { seven_day: week, five_hour: five } })?.five).toEqual({ used: 12, resets: Date.UTC(2027, 2, 7, 21) });
    for (const none of [null, undefined, { ...five, resets_at: null }, { ...five, utilization: null }]) expect(allowanceIn({ rate_limits: { seven_day: week, five_hour: none } })).toEqual({ used: 60.2, resets });
    for (const odd of [undefined, {}, { rate_limits: null }, { rate_limits: { seven_day: null } }, { rate_limits: { seven_day: { utilization: null, resets_at: null } } }]) expect(allowanceIn(odd)).toBeUndefined();
  });
  it('is asked for once for all, again after a while, and kept for an hour when no answer comes', async () => {
    let [now, asked, fails] = [0, 0, false];
    const told = allowance(async () => { asked++; if (fails) throw new Error('away'); return { used: asked, resets }; }, () => now);
    expect((await Promise.all([told(), told()])).map((a) => a?.used)).toEqual([1, 1]);
    now = 6 * 60_000;
    expect((await told())?.used).toBe(2);
    fails = true;
    now += 30 * 60_000;
    expect((await told())?.used).toBe(2);
    now += 40 * 60_000;
    expect(await told()).toBeUndefined();
  });
});
