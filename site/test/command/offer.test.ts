import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { fresh } from './fresh.ts';
import { studio } from './studio.ts';

const PAGE = 'studio/departments/sound/handbook/a-fall.md';
const HEAD = '---\nwhat: how a heavy thing falls\nstate: argued\nbasis: heard\nfrom: a job we had\n---\n';
const TAKEN = 'craft-here/sound/handbook/a-fall.md';

/** A craft of the test's own: without it the command would write into the one beside itself. */
function offering() {
  const made = studio({ env: { GREENLIGHT_CRAFT: 'craft-here' } });
  made.put('craft-here/production/department.md', '---\nwhat: x\n---\n');
  return made;
}

it('a page with nothing of the film in it goes into the craft, without saying from whom', async () => {
  const { call, put, read, root } = offering();
  put(PAGE, `${HEAD}The rope goes tight first. Sound and light.\n`);
  expect((await call('offer', PAGE)).out).toMatch(/^new: craft-here[/\\]sound[/\\]handbook[/\\]a-fall\.md\nRead it once more/);
  expect(read(TAKEN)).toBe(`${HEAD.replace('from: a job we had', 'from: offered by a production')}The rope goes tight first. Sound and light.\n`);
  expect(await call('offer', PAGE)).toMatchObject({ code: 1, err: expect.stringMatching(/^The shared craft has this very page/) });
  expect((await call('offer', PAGE, '--to', 'nowhere')).err).toMatch(/^Where is your checkout/);
  expect((await call('offer', PAGE, '--to', 'greenlight/craft')).err).toMatch(/^Where is your checkout/);
  expect(existsSync(join(root, 'greenlight'))).toBe(false);
});

it('a name, a day, a path or their words hold it back', async () => {
  const { call, put, root } = offering();
  put('studio/vision/notes.md', '- [ ] 2026-12-02 14:00 | harbour | it tips like a toy\n');
  put(PAGE, `${HEAD}In the harbour, on 2026-12-02,\nit tips, like a\ntoy. See /home/x/y.\n`);
  const { code, err } = await call('offer', PAGE);
  expect(code).toBe(1);
  expect(err.split('\n').slice(1)).toEqual([
    'line 7: a day: 2026-12-02', 'line 7: a name of the film: harbour', "line 8: the patron's words: it tips like a toy", 'line 9: a path of one computer: /home/x/y.',
  ]);
  expect(existsSync(join(root, TAKEN))).toBe(false);
  expect((await call('offer', 'studio/departments/sound/department.md')).err).toMatch(/^Only a page of a department can be offered/);
});

it('a page climbs into a checkout, and not into what npm has installed', async () => {
  const { root, put, change, yes, no } = await fresh();
  const craft = join(root, '../greenlight/craft');
  put('../greenlight/craft/production/department.md', '---\nwhat: x\n---\n');
  const page = put(PAGE, `${HEAD.replace('a job we had', 'boat-fall, Low Tide')}# Many small blows\n\nIn Low Tide we heard a door.\n`);
  expect(await no('offer', page, '--to', craft)).toContain('Low Tide');
  change(page, 'In Low Tide we heard a door.', 'Struck once, a hull sounds like a door.');
  change(page, 'boat-fall, Low Tide', 'a maker');
  expect(await no('offer', page, '--to', craft)).toContain('Where is your checkout');
  mkdirSync(join(craft, '../.git'));
  await yes('offer', page, '--to', craft);
  expect(readFileSync(join(craft, 'sound/handbook/a-fall.md'), 'utf8')).toContain('from: offered by a production');
  await no('offer', page, '--to', craft);
});
