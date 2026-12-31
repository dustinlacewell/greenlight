/** A production whose folders lie elsewhere, with its settings outside of it. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { studio } from './studio.ts';

const MOVES = [['studio/vision', 'film'], ['studio/verdicts', 'film/verdicts'], ['studio/areas', 'slate'], ['studio/departments', 'crew']];
const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';

it('the commands work in the folders the settings name, and leave the usual ones alone', async () => {
  const outside = mkdtempSync(join(tmpdir(), 'greenlight-settings-'));
  onTestFinished(() => rmSync(outside, { recursive: true, force: true }));
  const env: Record<string, string> = {};
  const { root, call, put, read } = studio({ env });
  const settings = JSON.parse(read('greenlight.json'));
  for (const [from, to] of MOVES) {
    mkdirSync(dirname(join(root, to)), { recursive: true });
    if (existsSync(join(root, from))) renameSync(join(root, from), join(root, to));
  }
  rmSync(join(root, 'greenlight.json'));
  writeFileSync(join(outside, 'greenlight.json'), JSON.stringify({ ...settings, paths: { vision: 'film', areas: 'slate', verdicts: 'film/verdicts', departments: 'crew' } }));
  Object.assign(env, { GREENLIGHT_PRODUCTION: root, GREENLIGHT_CONFIG: join(outside, 'greenlight.json') });

  expect((await call('verdict', FILM, 'mixed', 'The water is glass.')).code).toBe(0);
  expect(readFileSync(join(root, 'film/verdicts/harbour.md'), 'utf8')).toContain('The water is glass.');
  expect((await call('room', 'harbour/first-boat', 'say', 'light', 'One lamp for all of it')).code).toBe(0);
  expect(read('slate/harbour/first-boat/room/talk.md')).toContain('One lamp for all of it');
  put('film/notes.md', '- [ ] 2026-12-02 15:00 | film | slower\n');
  expect((await call('clock')).out).toContain('slower');
  expect((await call('board', 'add', 'rope', 'harbour/first-boat', '30', 'the creak')).code).toBe(0);
  expect(read('crew/production/open/board.md')).toContain('rope');
  expect(MOVES.map(([from]) => existsSync(join(root, from)))).toEqual([false, false, false, false]);
});
