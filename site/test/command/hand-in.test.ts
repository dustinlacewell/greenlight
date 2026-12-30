import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';
const OPEN = 'studio/departments/production/open';
const BACK = `${OPEN}/look-backs/rope.md`;
const PAGE = 'studio/departments/sound/handbook/ropes.md';
const BEGUN = '- 2026-12-02 14:00 | rope | harbour/first-boat | sound\n';
const whole = (happened: string): string => `# rope\n\n1. **What happened:** ${happened}\n2. **Changed:** changed: \`${PAGE}\`\n\n`
  + 'Nothing won: there was no time to keep anything of it.\n\nWe learned that a rope creaks, so from now on we let it.\n';

it('a piece is handed in with what really changed, and the next one needs its own look-back', async () => {
  const { call, put, read, root } = studio({ run: spawn });
  put(`${OPEN}/begun.md`, BEGUN);
  put(BACK, whole('it went well.'));
  put(PAGE, 'A rope creaks before it goes tight.\n');
  const handed = await call('hand-in', 'rope', FILM);
  expect(handed.out).toContain(`\nchanged: ${PAGE}\n`);
  const [file] = readdirSync(join(root, `${OPEN}/hand-ins`));
  expect(file).toBe('2026-12-02-160000-rope.json');
  expect(JSON.parse(read(`${OPEN}/hand-ins/${file}`))).toMatchObject({ job: 'rope', files: [{ path: FILM }], learned: 'We learned that a rope creaks, so from now on we let it.', nothingWon: 'there was no time to keep anything of it.' });
  expect((await call('hand-in')).out).toBe(`2026-12-02 16:00  rope: ${FILM}\n  We learned that a rope creaks, so from now on we let it.`);
  expect((await call('hand-in', 'rope', FILM)).err).toContain('the look-back is older than this piece');
});

it('says no while the look-back is the empty form', async () => {
  const { call, put } = studio({ run: spawn });
  put(`${OPEN}/begun.md`, BEGUN);
  await call('look-back', 'rope');
  expect(await call('hand-in', 'rope', FILM)).toMatchObject({ code: 1, err: 'Not handed in:\n- the look-back is still the empty form' });
});
