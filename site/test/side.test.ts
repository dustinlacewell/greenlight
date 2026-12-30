import { expect, it } from 'vitest';
import { LEAST, byKey, within } from '../src/editor/side.ts';

it('the library is never narrower than a card needs, and never more than half of the page', () => {
  expect([within(100, 1600), within(420, 1600), within(2000, 1600)]).toEqual([LEAST, 420, 800]);
});
it('the edge goes where the arrow points', () => {
  expect(byKey('ArrowLeft', 400)).toBeGreaterThan(400);
  expect(byKey('ArrowRight', 400)).toBeLessThan(400);
  expect([within(byKey('Home', 400)!, 1600), byKey('End', 400), byKey('a', 400)]).toEqual([800, LEAST, undefined]);
});
