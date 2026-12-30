import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PAGE = 'studio/vision/questions.md';

it('a question stands on top of its page until it is answered, under a name of its own', async () => {
  const { call, read } = studio();
  expect(await call('ask', 'Does the sea\ncome back?', 'Never', 'At the end', '--pick', '2', '--about', 'harbour')).toMatchObject({ code: 0, out: 'It lies before the owner. Go on with your own pick until they answer.' });
  await call('ask', 'Which light?', 'warm', 'cold', '--pick', '1');
  const [newest, older] = read(PAGE).split('\n## ').slice(1);
  expect(newest).toMatch(/^2026-12-02 16:00 \| q-[0-9a-f]{8}\n- \*\*question:\*\* Which light\?\n.*\n.*\n- \*\*our pick:\*\* 1\n- \*\*about:\*\* film\n/);
  expect(older).toContain('- **question:** Does the sea come back?\n- **first:** Never\n- **second:** At the end\n- **our pick:** 2\n- **about:** harbour\n');
  expect((await call('ask')).out).toMatch(/^q-[0-9a-f]{8}  Which light\?  \(waits\)\nq-[0-9a-f]{8}  Does the sea come back\?  \(waits\)/);
});

it('says no', async () => {
  const { call } = studio();
  expect(await call('ask', 'Which?', 'warm')).toMatchObject({ code: 1 });
  expect(await call('ask', 'Which?', 'warm', 'cold', '--pick', '1', '--about', 'nowhere')).toMatchObject({ code: 1 });
  expect(await call('ask', 'Which?', 'warm', 'cold', '--pick', '3')).toMatchObject({ code: 2 });
});
