import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { studio } from './studio.ts';

const BOAT = '# Boat\nplaces: film\n\n## Must be there\n1. a hull\n2. a rope\n';
const PICTURE = 'studio/output/harbour/first-boat/first-sheet.png';
const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';
const readMe = (out: string): string => readFileSync(/Read (\S+) and/.exec(out)![1], 'utf8');

it('keeps a piece in the house until every thing is seen or left out with a reason', async () => {
  let answer = '';
  const { call, put } = studio({ input: async () => answer });
  put('studio/masters/boat.md', BOAT);
  expect((await call('masters', 'seen', PICTURE)).err).toBe(`First: greenlight masters shows ${PICTURE} THING[,THING]`);
  const shown = await call('masters', 'shows', PICTURE, 'boat');
  expect(readMe(shown.out)).toContain('boat 1: a hull\nboat 2: a rope');
  answer = 'boat 1 yes | the hull\r\nboat 2 weak | barely';
  expect(await call('masters', 'seen', PICTURE)).toMatchObject({ code: 1, out: 'It stays in the house:\n- boat 2 is weak: a rope' });
  expect((await call('masters', 'without', PICTURE, 'boat', '2', 'no rope')).code).toBe(1);
  expect(await call('masters', 'without', PICTURE, 'boat', '2', 'the rope lies under the water')).toMatchObject({ code: 0, out: 'Nothing is lost.' });
});

it('takes no answer that says nothing', async () => {
  let answer = '  \n';
  const { call, put } = studio({ input: async () => answer });
  put('studio/masters/boat.md', BOAT);
  await call('masters', 'shows', PICTURE, 'boat');
  expect((await call('masters', 'seen', PICTURE)).err).toBe('There is no answer in it.');
  answer = 'I see a boat.';
  expect((await call('masters', 'seen', PICTURE)).err).toBe('No line has the form "boat 1 yes | what I see".');
  expect((await call('masters', 'shows', PICTURE, 'ship')).err).toBe('No master ship. There are: boat');
});

describe.skipIf(spawnSync('ffmpeg', ['-version']).status !== 0)('of a film', () => {
  it('shows the looker large moments of it, and nothing that names it', async () => {
    const { call, put, root } = studio({ run: spawn });
    put('studio/masters/boat.md', BOAT);
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);
    const words = readMe((await call('masters', 'shows', FILM, 'boat')).out);
    expect(words.match(/look-\w+\/(1|2|steps)\.jpg/g)).toHaveLength(3);
    expect(words).not.toContain('tilt');
  });
});
