import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';

it('their words stand on top of the page of the area, word for word', async () => {
  const { call, read, put } = studio();
  put('sketch.jpg', 'a sketch');
  expect(await call('verdict', FILM, 'liked', 'the rope "goes" first', '--about', 'sound, light', '--by', 'on the phone', '--picture', 'sketch.jpg'))
    .toMatchObject({ code: 0, out: 'written down in studio/verdicts/harbour.md. Before you change anything: greenlight gate remark NAME' });
  expect(read('studio/verdicts/harbour.md').split('\n## ')[1]).toBe(`tilt-2.mp4
- **the work:** \`${FILM}\`
- **words:** "the rope 'goes' first" (2026-12-02 16:00; on the phone)
- **pictures:** {picture sketch.jpg}
- **verdict:** liked
- **about:** sound, light
`);
  expect((await call('verdict')).out).toContain(`2026-12-02 16:00  liked: "the rope 'goes' first"  ${FILM}`);
});

it('a heart keeps the very file', async () => {
  const { call, read, root } = studio();
  expect(await call('verdict', FILM, '--heart')).toMatchObject({ code: 0, out: 'a heart, written down' });
  const { hash, copy } = JSON.parse(read('studio/vision/hearts.json')).at(-1);
  expect(copy).toBe(`studio/output/hearts/${hash}.mp4`);
  writeFileSync(join(root, FILM), 'another film lies over it');
  await call('verdict', FILM, '--heart');
  expect(JSON.parse(read('studio/vision/hearts.json')).filter((h: { file: string }) => h.file === FILM)).toHaveLength(2);
  expect(existsSync(join(root, copy))).toBe(true);
});

it('says no', async () => {
  const { call } = studio();
  expect(await call('verdict', FILM)).toMatchObject({ code: 1, err: 'Which? loved, liked, mixed, refused' });
  expect(await call('verdict', 'none.mp4', 'liked')).toMatchObject({ code: 1, err: 'none.mp4: no such file.' });
  expect(await call('verdict', FILM, 'liked', 'x', '--about', 'sound,nobody')).toMatchObject({ code: 1, err: 'No department nobody.' });
  expect(await call('verdict', FILM, 'great')).toMatchObject({ code: 2 });
});
