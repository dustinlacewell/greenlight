import { expect, it } from 'vitest';
import { goneBy, heardOut } from '../tools/release.ts';

it('clears away only old copies, and none that somebody runs from', () => {
  const names = ['live', 'notes', 'aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc', 'dddddddddddd'];
  expect(goneBy(names, ['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc'])).toEqual(['dddddddddddd']);
  expect(goneBy(names, ['aaaaaaaaaaaa', undefined, undefined])).toHaveLength(3);
});

it('waits for every part when one fails, and names all that failed', async () => {
  let ended = false;
  const slow = new Promise<void>((done) => { setTimeout(() => { ended = true; done(); }, 30); });
  await expect(heardOut([Promise.reject(new Error('first')), slow, Promise.reject(new Error('second'))])).rejects.toThrow('first\n\nsecond');
  expect(ended).toBe(true);
});
