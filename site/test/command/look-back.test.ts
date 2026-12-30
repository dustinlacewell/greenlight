import { expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { studio } from './studio.ts';

const OPEN = 'studio/departments/production/open';
const BACK = `${OPEN}/look-backs/rope.md`;
const BEGUN = '- 2026-12-02 14:00 | rope | harbour/first-boat | sound\n';

it('a job that never began, or whose look-back is the empty form, hands in nothing', async () => {
  const { call, put } = studio({ run: spawn });
  expect(await call('look-back', 'rope')).toMatchObject({ code: 1, err: '`rope` never began: greenlight begin rope PLACE DEPARTMENT' });
  put(`${OPEN}/begun.md`, BEGUN);
  expect((await call('look-back', 'rope')).out).toBe(`Fill in ${BACK}, then call this again.`);
  expect(await call('look-back', 'rope')).toMatchObject({ code: 1, out: 'the look-back is still the empty form' });
});

it('the open lines of a look-back are shown with their signs', async () => {
  const { call, put } = studio();
  put(BACK, '- [ ] sound and light: make it creak\n- [ ] nobody: nothing\n');
  expect((await call('look-back', '--of', 'light')).out).toMatch(/^[0-9a-f]{4}  sound and light: make it creak  \(asked by rope\)$/m);
});

it('a look-back that names a page really changed and ends with what was learned is whole', async () => {
  const { call, put } = studio({ run: spawn });
  put(`${OPEN}/begun.md`, BEGUN);
  put('studio/departments/sound/handbook/ropes.md', 'A rope creaks before it goes tight.\n');
  put(BACK, '# rope\n\n1. **What happened:** it went well.\n2. **Changed:** changed: `studio/departments/sound/handbook/ropes.md`\n\n'
    + 'Nothing won: there was no time to keep anything of it.\n\nWe learned that a rope creaks, so from now on we let it.\n');
  expect(await call('look-back', 'rope')).toMatchObject({ code: 0, out: 'It is whole. Hand in the piece with it: greenlight hand-in rope FILE' });
});
