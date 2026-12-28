import { describe, expect, it } from 'vitest';
import { hour, hours } from '../src/ui/format.ts';

describe('an hour is told with AM and PM', () => {
  const at = (h: number, m: number) => hour(new Date(2026, 11, 27, h, m).getTime());
  it('at midnight, at noon and between', () => {
    expect([at(0, 5), at(9, 30), at(12, 0), at(21, 55)]).toEqual(['12:05\u00a0AM', '9:30\u00a0AM', '12:00\u00a0PM', '9:55\u00a0PM']);
  });
  it('in the words of the crew, once', () => {
    expect(hours('Sheet by 18:55, clips by 19:25.')).toBe('Sheet by 6:55\u00a0PM, clips by 7:25\u00a0PM.');
    expect(hours(hours('at 10:05'))).toBe('at 10:05\u00a0AM');
  });
  it('leaves a length, a second of a film and a shape alone', () => {
    const same = 'It is 1:00 long, 00:12:04 in, 16:9, @12:30 and 20:27:30.24';
    expect(hours(same)).toBe(same);
  });
});
