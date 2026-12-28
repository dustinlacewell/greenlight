/** What the browser is told to fetch together with the page. */
import { afterAll, expect, it } from 'vitest';
import { firstAsked, standsAlone } from '../shared/early.ts';
import { thumbUrl } from '../shared/thumb.ts';
import { earlyLinks } from '../server/http/early.ts';
import { historyAnswer, topPicture } from '../server/read/history.ts';
import { fixture, PNG } from './fixture.ts';
import { NO_FILM } from '../src/no-film.ts';

const f = fixture();
afterAll(f.remove);
const url = (path: string) => new URL(`http://x${path}`);
const links = (path: string) => earlyLinks(url(path), async (day) => topPicture(f.root, day));

it('a day stands on its own answer, everything else on the film', () => {
  expect(['/history/2026-12-27', '/history/2026-12-27/media', '/history', '/', '/history/2026-12-27/row'].map(standsAlone)).toEqual([true, true, false, false, false]);
  expect([firstAsked('/history/2026-12-27'), firstAsked('/now')]).toEqual(['/api/history/2026-12-27', '/api/state']);
});
it('names the picture on top of a past day under the address the page asks for, once the days are read', async () => {
  f.put('studio/output/a b/one.png', PNG);
  const film = { ...NO_FILM, hearts: [{ file: 'studio/output/a b/one.png', at: '2026-12-20 12:00', same: true }] };
  expect(await links('/history/2026-12-20')).not.toContain('image');
  const day = JSON.parse((await historyAnswer(f.root, film, url('/api/history/2026-12-20')))!.body);
  const top = day.works[0].file;
  await expect.poll(() => links('/history/2026-12-20')).toContain(`<${thumbUrl(top.path, top.mtime)}>; rel=preload; as=image`);
  for (const other of ['/history/2026-12-20/media', '/history/2026-12-20?shot=x', '/now']) expect(await links(other)).not.toContain('image');
});
