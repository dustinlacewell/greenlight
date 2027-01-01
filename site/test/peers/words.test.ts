import { expect, it } from 'vitest';
import type { PeerRow } from '../../shared/peers.ts';
import { at, groupsOf, optionName, shareOf, sharesOf, stateOf, tookOf, until } from '../../src/settings/peers/words.ts';

const NOW = new Date(2026, 11, 3, 9, 0).getTime();
const YESTERDAY = new Date(2026, 11, 2, 21, 40).getTime();
const peer = (more: Partial<PeerRow> = {}): PeerRow => ({ name: 'next-door', here: false, taken: 0, better: 0, ...more });

it('says whether a peer is there, and when it last was', () => {
  expect(stateOf(peer({ here: true }), true)).toBe('Here now');
  expect(stateOf(peer({ trouble: 'away', last: YESTERDAY }), true, NOW)).toBe(`Last here ${at(YESTERDAY, NOW)}`);
  expect(at(YESTERDAY, NOW)).toMatch(/^yesterday, /);
  expect(stateOf(peer({ trouble: 'away' }), true)).toBe('Not here yet');
  expect(stateOf(peer(), true)).toBe('Connecting…');
  expect(stateOf(peer({ trouble: 'unknown' }), true)).toBe('It needs a new invite');
  expect(stateOf(peer({ folder: 'P:/next-door' }), true)).toBe('Its folder is missing');
});

it('counts what they share and what we took', () => {
  expect(sharesOf(peer())).toBe('');
  expect(sharesOf(peer({ files: 0 }))).toBe('Shares nothing yet');
  expect(sharesOf(peer({ files: 85 }))).toBe('Shares 85 files');
  expect(tookOf(peer())).toBe('Nothing taken');
  expect(tookOf(peer({ taken: 1 }))).toBe('1 thing taken');
  expect(tookOf(peer({ taken: 3, better: 2 }))).toBe('3 things taken, 2 better now');
});

it('says what goes, and what stays', () => {
  expect(shareOf({ on: [] })).toBe('Nothing yet');
  expect(shareOf({ on: ['stock/sound'] })).toBe('Looking through your files…');
  expect(shareOf({ on: ['stock/sound'], files: 160, held: 14 })).toBe('160 files, 14 held back');
  expect(optionName({ path: 'departments/sound' })).toBe('Sound');
  const option = (path: string) => ({ path, kind: 'stock' as const, files: 1 });
  expect(groupsOf({ options: [option('stock/sound'), option('stock/light')], share: ['stock/sound'], goes: [{ path: 'stock/sound/rope.md', size: 4, of: 'stock/sound' }], held: [] }).map(({ name }) => name)).toEqual(['Sound, from the stock']);
});

it('names the end of an invite by its day', () => {
  expect(until(new Date(2026, 11, 3, 21, 40).getTime(), NOW)).toMatch(/^today, /);
  expect(until(new Date(2026, 11, 4, 8, 0).getTime(), NOW)).toMatch(/^tomorrow, /);
});
