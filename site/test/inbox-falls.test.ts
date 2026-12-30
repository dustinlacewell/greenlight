/** The program may end at any write. Run again, the same things wait, each once. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { keepAllowance } from '../server/allowance/file.ts';
import { openBox } from '../server/director/inbox/box.ts';
import { fiveTurn } from '../server/director/inbox/five.ts';
import { hourTurn } from '../server/director/inbox/hour.ts';
import { pagesCame, watched } from '../server/director/inbox/pages.ts';
import { planTurn } from '../server/director/inbox/plans.ts';
import { changePlans, listPlans } from '../server/planned/store.ts';
import { fixture } from './fixture.ts';

const falls = vi.hoisted(() => ({ left: Infinity, writes: 0 }));
vi.mock('../../core/store/whole.ts', async (original) => {
  const real = await original<typeof import('../../core/store/whole.ts')>();
  return { ...real, writeWhole: (path: string, data: string) => { if (falls.left-- <= 0) throw new Error('fallen'); falls.writes++; real.writeWhole(path, data); } };
});

const HOUR = 3600_000;
const start = new Date(2027, 2, 2, 8, 0).getTime();
const now = start + HOUR + 1000;
let f: ReturnType<typeof fixture>;
afterEach(() => f.remove());

/** A production as the old ways left it: an hour over, a plan due, five hours running out, and pages partly told. */
async function laidDown() {
  falls.left = Infinity;
  f = fixture();
  f.put('greenlight.json', '{"director":{"hour":"hour.md","hears":true}}');
  f.put('hour.md', 'Look.');
  f.put('cache/greenlight/director/hour.json', `{"at":${start}}`);
  f.put('cache/greenlight/watch.json', '["old"]');
  keepAllowance(f.root, { used: 41, resets: now + 80 * HOUR, five: { used: 90, resets: now + 2 * HOUR } }, now);
  await changePlans(f.root, 'add', { title: 'The night', words: 'Look.', when: { every: 'day', at: '09:00' } }, start);
  falls.writes = 0;
}
async function round() {
  const box = openBox(f.root, () => now);
  await hourTurn(f.root, box, now);
  await fiveTurn(f.root, box, now);
  await planTurn(f.root, box, now);
  await box.change((inbox) => pagesCame(inbox, [{ id: 'note:a:1', words: 'old' }, { id: 'verdict:o:1:on "x"', words: 'v', unnamed: true }], watched(f.root), now));
  return box;
}
const state = (box: ReturnType<typeof openBox>) => ({
  waits: box.read().items.map((i) => i.id.replace(/plan:p-\w+/, 'plan:P')).sort(),
  done: Object.keys(box.read().done).sort(),
  clock: readFileSync(join(f.root, 'cache/greenlight/director/hour.json'), 'utf8'),
  plan: listPlans(f.root)[0].last?.how,
});

it('comes to the same after a fall at every write', async () => {
  await laidDown();
  const clean = state(await round());
  const writes = falls.writes;
  expect(clean.waits).toEqual([`five:${now + 2 * HOUR}`, `hour:${start}`, `plan:P:${start + HOUR}`]);
  expect(clean.done).toEqual(['note:a:1', 'verdict:o:1:on "x"']);
  expect([writes, clean.plan]).toEqual([6, 'handed']);
  f.remove();
  for (let k = 0; k < writes; k++) {
    await laidDown();
    falls.left = k;
    await round().catch(() => {});
    falls.left = Infinity;
    expect(state(await round()), `fallen after ${k} writes`).toEqual(clean);
    f.remove();
  }
  f = fixture();
});
