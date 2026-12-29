/** What lights the table: the picture one looks at, and its colour. */
import { describe, expect, it } from 'vitest';
import { brightest, colourOf } from '../src/ui/table/brightest.ts';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

describe('which picture lights the table', () => {
  it('the largest that is seen, and never a small one', () => {
    expect(brightest([box(0, 0, 120, 80), box(0, 0, 400, 200), box(0, 100, 900, 380)], 1200, 800)).toBe(2);
    expect(brightest([box(0, 0, 120, 80)], 1200, 800)).toBe(-1);
  });
  it('one that has gone by gives no light', () => {
    expect(brightest([box(0, -400, 900, 380), box(0, 700, 900, 380)], 1200, 800)).toBe(1);
  });
  it('of two alike, the one where the eye rests', () => {
    expect(brightest([box(0, 0, 900, 200), box(0, 240, 900, 200), box(0, 600, 900, 200)], 1200, 800)).toBe(1);
  });
});

describe('the colour of the light', () => {
  it('what is bright counts more than the dark round it', () => {
    expect(colourOf([200, 100, 0, 255, 0, 0, 0, 255])).toEqual([200, 100, 0]);
  });
  it('a black picture gives none', () => expect(colourOf([0, 0, 0, 255])).toBeNull());
});
