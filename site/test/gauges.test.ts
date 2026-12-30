import { describe, expect, it } from 'vitest';
import { ofWeek } from '../src/allowance/gauges.ts';

const NOW = Date.UTC(2026, 0, 14, 12);
const DAY = 24 * 3600_000;
/** `left` days before the week ends; an even pace is at (7 - left) of 7 */
const week = (used: number, left: number) => ofWeek({ used, resets: NOW + left * DAY }, NOW);

describe('a bar takes colour only when it asks for them', () => {
  it('stays grey at or under the even pace', () => expect(week(40, 3.5).warns).toBe(false));
  it('takes it over the even pace', () => expect(week(60, 3.5).warns).toBe(true));
  it('takes it when nearly all is used, also behind the pace', () => expect(week(86, .5).warns).toBe(true));
  it('has none when nothing is known', () => expect(ofWeek(undefined, NOW).warns).toBe(false));
});
