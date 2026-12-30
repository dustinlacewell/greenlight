import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PAGE = 'studio/vision/wants.md';

it('a want waits until it is signed, and every want of that job is signed at once', async () => {
  const { call, read } = studio();
  await call('want', 'tide', 'I want the water  slower here');
  await call('want', 'tide', 'I want the gulls to leave first');
  await call('want', 'lamp', 'I want the lamp to stay dark');
  expect(read(PAGE)).toContain('\n- [ ] 2026-12-02 16:00 | tide | I want the water slower here\n');
  expect(await call('want', '--sign', 'tide')).toMatchObject({ code: 0, out: 'signed: I want the water slower here\nsigned: I want the gulls to leave first' });
  expect((await call('want')).out).toBe('lamp: I want the lamp to stay dark');
});

it('says no', async () => {
  const { call } = studio();
  expect(await call('want', 'tide', 'slower water')).toMatchObject({ code: 1, err: 'Say it in a sentence: greenlight want JOB "I want ..."' });
  expect(await call('want', '--sign', 'tide')).toMatchObject({ code: 1, err: '`tide` has no want that waits.' });
});
