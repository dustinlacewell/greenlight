import { expect, it } from 'vitest';
import { goneBy } from '../tools/release.ts';

it('clears away only old copies, and none that somebody runs from', () => {
  const names = ['live', 'notes', 'aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc', 'dddddddddddd'];
  expect(goneBy(names, ['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc'])).toEqual(['dddddddddddd']);
  expect(goneBy(names, ['aaaaaaaaaaaa', undefined, undefined])).toHaveLength(3);
});
