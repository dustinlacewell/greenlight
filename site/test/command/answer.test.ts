import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const NOTES = 'studio/vision/notes.md';
const PAGE = 'studio/departments/production/open/look-backs/rope.md';
const signs = (out: string): string[] => out.split('\n').map((line) => line.slice(0, 4));

it('closes the line of the sign, in the page it stands in', async () => {
  const { call, put, read } = studio();
  put(NOTES, '- [ ] 2026-12-02 14:00 | harbour | too thin\n');
  put(PAGE, '- [ ] sound: listen to the hull\n');
  const listed = await call('answer');
  expect(listed.code).toBe(0);
  const [note] = signs(listed.out);
  expect((await call('answer', note, '  twice  as\nthick ')).out).toBe('answered: harbour: too thin (2026-12-02 14:00)');
  expect(read(NOTES)).toBe('- [x] 2026-12-02 14:00 | harbour | too thin -> twice as thick (2026-12-02 16:00)\n');
  const asked = (await call('answer')).out.split('\n').find((line) => line.includes('asked:'))!.slice(0, 4);
  expect(await call('answer', asked, 'done')).toMatchObject({ code: 1, err: expect.stringMatching(/^Begin with one of/) });
  expect(await call('answer', asked, 'changed: no/such.md')).toMatchObject({ code: 1, err: 'There is no such file: no/such.md' });
  expect((await call('answer', asked, `changed: ${NOTES}`)).code).toBe(0);
  expect(read(PAGE)).toBe(`- [x] sound: listen to the hull -> changed: ${NOTES}\n`);
});

it('touches nothing where the sign names none or two, or nothing came of it', async () => {
  const { call, put, read } = studio();
  const line = '- [ ] 2026-12-02 14:00 | harbour | too thin\n';
  put(NOTES, line + line);
  const [sign] = signs((await call('answer')).out);
  expect(await call('answer', sign, 'x')).toMatchObject({ code: 1, err: `2 lines have the sign ${sign}; answer the older one by hand.` });
  expect(await call('answer', 'zzzz', 'x')).toMatchObject({ code: 1, err: 'No open line has the sign zzzz.' });
  put(NOTES, line);
  expect(await call('answer', sign, '  ')).toMatchObject({ code: 1, err: 'What came of it? greenlight answer SIGN "..."' });
  expect(read(NOTES)).toBe(line);
});
