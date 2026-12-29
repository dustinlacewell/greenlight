/** Pictures in rows: whole, in order, near a good height, the first one large where it is all the same. */
import { describe, expect, it } from 'vitest';
import { arrange, arrangeAround, heightOf } from '../src/mosaic/arrange.ts';

const room = { width: 760, gap: 6, most: 460 };
const many = (n: number, shape = 2.39) => Array.from({ length: n }, () => shape);
const rows = (shapes: number[], width = room.width) => arrange(shapes, { ...room, width }).map((r) => r.many);

describe('the rows of a mosaic', () => {
  it('are made for few and for many', () => {
    expect([1, 2, 3, 4, 6].map((n) => rows(many(n)))).toEqual([[1], [2], [1, 2], [2, 2], [2, 2, 2]]);
  });
  it('hold every picture once, in its order', () => {
    const shapes = [2.39, .5, 1, 1.78, .7, 2.39, 1, 1, .4, 1.5, 3];
    const all = arrange(shapes, room);
    expect(all.flatMap((r) => shapes.slice(r.from, r.from + r.many))).toEqual(shapes);
    for (const r of all) expect(heightOf(shapes.slice(r.from, r.from + r.many), room)).toBeGreaterThan(70);
  });
  it('stand one beneath the other on a phone, tall ones side by side', () => {
    expect(rows(many(3), 320)).toEqual([1, 1, 1]);
    expect(rows(many(2, .5), 320)).toEqual([2]);
  });
  it('give the one that plays the whole width', () => {
    expect(arrangeAround(many(4), room, 1)).toEqual([{ from: 0, many: 1 }, { from: 1, many: 1 }, { from: 2, many: 2 }]);
    expect(arrange([], room)).toEqual([]);
  });
});
