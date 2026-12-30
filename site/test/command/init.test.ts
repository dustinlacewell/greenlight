import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { studio } from './studio.ts';

it('lays down a production that can be worked in at once, also from where none is', async () => {
  const bare = mkdtempSync(join(tmpdir(), 'greenlight-init-'));
  onTestFinished(() => rmSync(bare, { recursive: true, force: true }));
  const { call } = studio({ folder: bare });
  const made = await call('init', 'my-film');
  expect(made).toMatchObject({ code: 0, out: expect.stringMatching(/^"my-film" lies in .*my-film\n\nNow, in this order:\n1\. /) });
  const there = (name: string): boolean => existsSync(join(bare, 'my-film', name));
  expect(['greenlight.json', '.gitignore', 'studio/output', 'studio/areas/opening/the-way-through.md', 'studio/vision/the-work.md'].map(there)).toEqual([true, true, true, true, true]);
  expect(there('gitignore')).toBe(false);
  expect((await call('init', 'my-film')).err).toMatch(/^There is a production in .*my-film already\.$/);
});

it('writes over nothing that is there, and takes the name it is given', async () => {
  const { call, put, read } = studio();
  put('film/studio/vision/the-work.md', 'mine');
  put('film/studio/areas/x/idea.md', 'an area');
  expect((await call('init', 'film', '--name', 'Der Film — schön')).code).toBe(0);
  expect(read('film/studio/vision/the-work.md')).toBe('mine');
  expect(JSON.parse(read('film/greenlight.json')).name).toBe('Der Film — schön');
  expect(() => read('film/studio/areas/opening/won.md')).toThrow();
});
