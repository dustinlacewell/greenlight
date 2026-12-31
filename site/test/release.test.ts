import { expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { goneBy, heardOut, runsFrom } from '../tools/release.ts';

it('clears away only old copies, and none that somebody runs from', () => {
  const names = ['live', 'notes', 'aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc', 'dddddddddddd'];
  expect(goneBy(names, ['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc'])).toEqual(['dddddddddddd']);
  expect(goneBy(names, ['aaaaaaaaaaaa', undefined, undefined])).toHaveLength(3);
});

it('knows the copy a running program wrote down, and is not disturbed where none ran', () => {
  const folder = mkdtempSync(join(tmpdir(), 'runs-'));
  writeFileSync(join(folder, 'rooms.json'), JSON.stringify({ pid: 1, folder: join(folder, 'cccccccccccc') }));
  expect(runsFrom(join(folder, 'rooms.json'))).toBe('cccccccccccc');
  expect(runsFrom(join(folder, 'host.json'))).toBeUndefined();
  rmSync(folder, { recursive: true });
});

it('waits for every part when one fails, and names all that failed', async () => {
  let ended = false;
  const slow = new Promise<void>((done) => { setTimeout(() => { ended = true; done(); }, 30); });
  await expect(heardOut([Promise.reject(new Error('first')), slow, Promise.reject(new Error('second'))])).rejects.toThrow('first\n\nsecond');
  expect(ended).toBe(true);
});
