/** What is different in a page since a moment. No git is run: its answers are handed in. */
import { expect, it } from 'vitest';
import { difference } from '../../../command/difference.ts';
import type { Run } from '../../../command/programs.ts';
import { openProduction } from '../../../core/production.ts';
import { NOW, studio } from './studio.ts';

const PAGE = 'studio/departments/sound/handbook/ropes.md';

/** A git that has these answers, by the word that follows the folder. No answers: the folder is none of git's. */
const git = (answers: Record<string, string>): Run => (_, args) => ({ status: 0, stdout: new TextEncoder().encode(answers[args[2]] ?? ''), stderr: new Uint8Array() });

it('without git the clock of the file says only that it was changed', () => {
  const { root, put } = studio();
  put(PAGE, 'A rope creaks.\n'); // an hour before now
  const desk = { production: openProduction(root), run: git({}) };
  expect([difference(desk, PAGE, new Date('2026-12-02T14:00:00')), difference(desk, PAGE, new Date(NOW))]).toEqual(['', undefined]);
});

it('with git it keeps the changed lines, and a page that was only touched is not changed', () => {
  const { root, put } = studio();
  put(PAGE, 'A rope creaks.\n');
  const [production, since] = [openProduction(root), new Date('2026-12-02T14:00:00')];
  const known = { 'rev-parse': 'true\n', 'rev-list': 'abc\n', 'ls-tree': `${PAGE}\n` };
  expect(difference({ production, run: git({ ...known, diff: 'diff --git a b\nindex 1..2\n@@ -1 +1 @@\n-A rope.\n+A rope creaks.\n' }) }, PAGE, since)).toBe('@@ -1 +1 @@\n-A rope.\n+A rope creaks.');
  expect(difference({ production, run: git(known) }, PAGE, since)).toBeUndefined();
  expect(difference({ production, run: git({ 'rev-parse': 'true\n' }) }, PAGE, since)).toBe('+A rope creaks.');
});
