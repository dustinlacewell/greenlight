import { expect, it } from 'vitest';
import { studio } from './studio.ts';

it('tells what they said of a piece, newest first, and what waits for a word', async () => {
  const { call } = studio();
  const { code, out } = await call('heard', 'harbour/first-boat');
  expect(code).toBe(0);
  expect(out).toContain('\nTHEY SAID\n- mixed: "it tips like a toy" (2026-12-01 17:40, studio/output/harbour/first-boat/tilt-1.mp4)');
  expect(out.indexOf('I want to smell the mud')).toBeLessThan(out.indexOf('this rope is too thick'));
  expect(out).toContain('\nSHOWN, AND NO WORD YET\n- 2026-12-02 15:10, studio/output/harbour/first-boat/tilt-2.mp4: The first boat, heavier');
  expect(out).not.toContain('lamp');
});

it('says whether the loved file is still the one they loved', async () => {
  const { call, put } = studio();
  const line = async () => (await call('heard')).out;
  expect(await line()).toBe('- 2026-12-01 16:02  studio/output/harbour/quay/fog-1.mp4  unchanged');
  put('studio/output/harbour/quay/fog-1.mp4', 'another film');
  expect(await line()).toContain('CHANGED since, and no copy was kept');
});

it('says so where nothing was said, and wants a place that is there', async () => {
  const { call, put } = studio();
  expect((await call('heard', 'market')).out).toContain('2026-12-01 18:20, film: Can it begin without music?');
  put('studio/vision/notes.md', '');
  expect((await call('heard', 'market')).out).toBe('Nothing of market was shown yet, and they said nothing of it.');
  expect(await call('heard', 'nowhere')).toMatchObject({ code: 1 });
});
