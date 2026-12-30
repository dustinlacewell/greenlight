import { expect, it } from 'vitest';
import { byKey, within, type SideOf } from '../src/ui/side/side.ts';

const right: SideOf = { id: 'library', at: 'right', name: 'the library', first: 380, least: 280, most: 0.5 };
const left: SideOf = { ...right, at: 'left' };

it('a side is never narrower than its cards need, and never more than its share of the page', () => {
  expect([within(right, 100, 1600), within(right, 420, 1600), within(right, 2000, 1600)]).toEqual([280, 420, 800]);
});
it('the edge goes where the arrow points', () => {
  expect([byKey(right, 'ArrowLeft', 400)! > 400, byKey(right, 'ArrowRight', 400)! < 400]).toEqual([true, true]);
  expect([byKey(left, 'ArrowLeft', 400)! < 400, byKey(left, 'ArrowRight', 400)! > 400]).toEqual([true, true]);
  expect([within(right, byKey(right, 'Home', 400)!, 1600), byKey(right, 'End', 400), byKey(right, 'a', 400)]).toEqual([800, 280, undefined]);
});
