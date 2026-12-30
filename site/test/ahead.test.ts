/** Which small pictures are made before anybody asks. */
import { existsSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { inside } from '../server/base/inside.ts';
import { missing, wanted } from '../server/media/ahead.ts';
import { pictures } from '../server/media/pictures.ts';
import { assemble } from '../server/model/assemble.ts';
import { NO_FILM } from '../src/no-film.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const DOOR = 'studio/output/opening/quay-gate/door.png';
const HOUR = 3_600_000;

it('the last two days, the newest first; what stands large in all its sizes', () => {
  const now = 100 * HOUR;
  const file = (path: string, hoursAgo: number, kind: 'image' | 'video' | 'audio' = 'image') => ({ path, kind, mtime: now - hoursAgo * HOUR, size: 1 });
  const film = { ...NO_FILM, choices: [{ thing: 'x', ts: 1, options: [{ n: 1, note: '', media: file('option.mp4', 3, 'video') }] }] };
  const wants = wanted(film, [file('old.png', 49), file('a.png', 2), file('b.png', 1), file('c.wav', 1, 'audio'), file('being-written.png', 0)], now);
  expect(wants.map((w) => [w.path, w.small])).toEqual([
    ['b.png', { width: 360 }], ['a.png', { width: 360 }],
    ['option.mp4', { width: 360 }], ['option.mp4', { width: 1280 }], ['option.mp4', { which: 1 }], ['option.mp4', { width: 160 }],
  ]);
});

it('are found under the name the page gets them by, and once', async () => {
  const list = () => missing(f.root)(wanted(assemble(f.root), [], Date.now() + 60_000));
  const all = list();
  const small = pictures(f.root);
  // On a full processor one made beforehand may take minutes; who asks for it hurries it.
  small.beforehand(all);
  const out = await small.small(inside(f.root, DOOR)!, { width: 360 });
  expect(all.map((a) => a.out)).toContain(out);
  expect(existsSync(out!)).toBe(true);
  expect(list().map((a) => a.out)).not.toContain(out);
}, 30_000);
