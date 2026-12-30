import { join } from 'node:path';
import { expect, it } from 'vitest';
import { memoryFolder } from '../server/accounts/places.ts';
import { settingsFor } from '../server/director/claude.ts';

it('names the memory of a place as Claude Code does', () => {
  expect(memoryFolder('home', 'P:\\low-tide film')).toBe(join('home', 'projects', 'P--low-tide-film', 'memory'));
});
it('keeps one memory on every account, and sets nothing for the standard login', () => {
  expect(settingsFor({ folder: '/work', account: '/second' }, '/first')).toEqual({ autoMemoryDirectory: join('/first', 'projects', '-work', 'memory') });
  expect(settingsFor({ folder: '/work', compactAt: 9 }, '/first')).toEqual({ autoCompactWindow: 9 });
});
