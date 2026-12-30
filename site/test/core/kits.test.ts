import { expect, it } from 'vitest';
import { readKit, readLaid } from '../../../core/formats/kits.ts';
import { glob } from '../../../core/formats/patterns.ts';

it('a kit may write an empty list or group where it has nothing to say', () => {
  expect(readKit('{"name": "a", "stock": ["x"], "departments": [], "not": {}}')).toMatchObject({ departments: [], leave: [] });
});

it('a list of what was laid down that names a place outside is not believed', () => {
  expect(readLaid('')).toEqual({ version: '', files: {} });
  for (const bad of ['[]', '{', '{"files": {"stock/../x": "1"}}', '{"files": {"vision/x": "1"}}']) expect(readLaid(bad)).toBeUndefined();
});

it('a sign like [a&] stops nothing', () => {
  expect([glob('[a&]').test('&'), glob('[!a&]').test('&')]).toEqual([true, false]);
});
