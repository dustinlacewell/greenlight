import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { notes } from '../../../core/formats/notes.ts';
import { noteSaid } from '../../../core/rules/said.ts';
import { fresh } from './fresh.ts';
import { studio } from './studio.ts';

const NOTES = 'studio/vision/notes.md';
const KEPT = 'cache/greenlight/watch.json';
const note = (words: string): string => `- [ ] 2026-12-02 15:00 | film | ${words}\n`;

it('each thing is handed out once, and only when they have been silent for a while', async () => {
  let paused = 0;
  const { call, put, read } = studio({
    pause: async (seconds) => {
      paused += seconds;
      if (paused === 6) put(NOTES, note('slower'));
      if (paused === 12) put(NOTES, note('slower') + note('much slower'));
    },
  });
  put(NOTES, '');
  expect((await call('watch', '--wait', '0')).out).toBe('From now on nothing of theirs is missed.\nNothing new.');
  expect(await call('watch', '--wait', '100')).toMatchObject({ code: 0, out: 'note, film: slower (2026-12-02 15:00)\nnote, film: much slower (2026-12-02 15:00)' });
  expect(paused).toBe(24);
  expect(JSON.parse(read(KEPT))).toContain('note, film: much slower (2026-12-02 15:00)');
  expect(await call('watch', '--wait', '0')).toMatchObject({ code: 1, out: 'Nothing new.' });
});

it('with --json it lists all there is, each with a name, and remembers nothing', async () => {
  const { call, put, root } = studio();
  put(NOTES, note('slower') + note('slower'));
  put('intake/letter.md', '# A letter\n');
  const listed: { id: string; words: string; unnamed: boolean }[] = JSON.parse((await call('watch', '--json', '--wait', '0')).out);
  expect(listed[0]).toMatchObject({ words: 'note, film: slower (2026-12-02 15:00)', unnamed: false });
  expect(listed[1].id).toBe(`${listed[0].id}#2`);
  expect(listed.map((one) => one.words)).toContain('file: intake/letter.md A letter');
  expect(existsSync(join(root, KEPT))).toBe(false);
});

it('a broken page is waited for, not told as news', async () => {
  const { call, put } = studio();
  await call('watch', '--wait', '0');
  put('studio/vision/hearts.json', '[{"file": ');
  put(NOTES, note('slower'));
  expect(await call('watch', '--wait', '0')).toMatchObject({ code: 1, out: 'Nothing new.' });
});

it('a verdict that names no file reaches the director', async () => {
  const { call, put } = studio();
  await call('watch', '--wait', '0');
  put('studio/verdicts/harbour.md', '# Harbour\n\n## the colour of the sea\n- **words:** "too green" (2026-12-02 15:00; said aloud)\n- **verdict:** mixed\n');
  expect((await call('watch', '--wait', '0')).out).toBe('verdict, mixed: "too green" on "the colour of the sea" (2026-12-02 15:00)');
});

it('a file they bring is news once, a note that is ticked off is none', async () => {
  const { call, put } = studio();
  put(NOTES, note('slower'));
  await call('watch', '--wait', '0');
  put(NOTES, note('slower').replace('- [ ]', '- [x]').replace('\n', ' -> it is\n'));
  expect(await call('watch', '--wait', '0')).toMatchObject({ code: 1, out: 'Nothing new.' });
  put('intake/a-lamp.png', 'x');
  expect((await call('watch', '--wait', '0')).out).toContain('file: intake/a-lamp.png');
  expect(await call('watch', '--wait', '0')).toMatchObject({ code: 1 });
});

it('a file they bring wakes the director once; ticking a note off is no news', async () => {
  const { call, put, yes, no } = await fresh();
  put('studio/vision/notes.md', '# Notes\n\n- [ ] 2027-03-02 14:06 | film | Quieter\n');
  await call('watch', '--wait', 0);
  put('intake/a-lamp.png', 'x');
  expect(await yes('watch', '--wait', 0)).toContain('file: intake/a-lamp.png');
  put('studio/vision/notes.md', '# Notes\n\n- [x] 2027-03-02 14:06 | film | Quieter -> It is.\n');
  await no('watch', '--wait', 0);
});

it('--json lists all there is each time in the words that are remembered, and remembers nothing itself', async () => {
  const { call, put, read, yes, there } = await fresh();
  const listing = async (): Promise<{ id: string; words: string }[]> => JSON.parse((await yes('watch', '--json', '--wait', 0)).split('\n')[0]);
  put('intake/a-lamp.png', 'x');
  const first = await listing();
  expect(first).toContainEqual({ id: 'file:intake/a-lamp.png:1', words: 'file: intake/a-lamp.png (0.0 MB)', unnamed: false });
  expect(await listing()).toEqual(first);
  expect(there('cache/greenlight/watch.json')).toBe(false);
  await call('watch', '--wait', 0);
  expect(JSON.parse(read('cache/greenlight/watch.json')).sort()).toEqual(first.map((one) => one.words).sort());
});

it('what the site adds to a note gives it no new name', async () => {
  const line = '- [ ] 2027-03-02 14:06 | film | Quieter';
  const [plain, more] = [line, `${line} {answered before: no}`].map((text) => noteSaid(notes(text)[0]).id);
  expect(plain).toBe(more);
});

it('a verdict that names no file reaches the director', async () => {
  const { call, put, yes } = await fresh();
  await call('watch', '--wait', 0);
  put('studio/verdicts/harbour.md', '# Verdicts\n\n## The door\n- **words:** "It is too heavy." (2027-03-02 14:05; said to the director)\n- **verdict:** mixed\n');
  const said = await yes('watch', '--wait', 0);
  for (const wanted of ['It is too heavy.', 'on "The door"']) expect(said).toContain(wanted);
});
