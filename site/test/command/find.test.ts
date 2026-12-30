import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PAGE = 'studio/knowledge/a-thing.md';

it('finds a page by its words, and follows it when it is changed or goes', async () => {
  const { call, put, root } = studio();
  expect(await call('find', 'the xylophone')).toMatchObject({ out: expect.stringContaining('No page of ours that stands has the word: xylophone. That does not mean that we have nothing') });
  put(PAGE, '# Wood\n\nA xylophone is struck with two sticks of wood.\n');
  expect((await call('find', 'xylophones')).out).toContain(`READ THESE FIRST\n  ${PAGE}:3\n    A xylophone is struck with two sticks of wood.`);
  put(PAGE, '# Strings\n\nNow this page tells of the harp and its long strings.\n');
  expect((await call('find', 'xylophone')).out).not.toContain(PAGE);
  expect((await call('find', 'harp', '--more', 'facts')).out).toMatch(/^FACTS \(the library\)\n {2}studio\/knowledge\/a-thing\.md:3\n/);
  rmSync(join(root, PAGE));
  expect(await call('find', 'harp', '--more', 'facts')).toMatchObject({ code: 1, out: 'FACTS (the library)\n' });
});

it('knows the names of the crew and the signs of trouble', async () => {
  const { call, put } = studio();
  put('studio/words.md', '## Things\n\n| thing | also called | see also | first |\n|---|---|---|---|\n| the hull | the big wooden one | rope | studio/stock/sound/wet-rope/card.md |\n\n'
    + '## Signs\n\n| what you see | cause | first |\n|---|---|---|\n| the mud looks like plastic | one kind of light only | studio/knowledge/tides/slack-water.md |\n');
  expect((await call('find', 'where is the big wooden one?')).out).toMatch(/^THE HULL: open studio\/stock\/sound\/wet-rope\/card\.md\. see also rope\n/);
  expect((await call('find', 'our mud looks like plastic')).out).toMatch(/^IT MAY BE THIS: the mud looks like plastic\n {2}cause: one kind of light only\n {2}open studio\/knowledge\/tides\/slack-water\.md/);
});

it('reads what the settings add, and not what they leave out', async () => {
  const { call, put, read } = studio();
  put(PAGE, '# Wood\n\nA xylophone is struck with two sticks of wood.\n');
  put('notes/deep/more.md', '# More\n\nThe xylophone of the harbour master is broken.\n');
  put('greenlight.json', JSON.stringify({ ...JSON.parse(read('greenlight.json')), find: { also: ['notes/**/*.md'], not: ['studio/knowledge'] } }));
  const { out } = await call('find', 'xylophone');
  expect(out).toContain('notes/deep/more.md:3');
  expect(out).not.toContain(PAGE);
});

it('two may ask at once before there is an index', async () => {
  const { call } = studio();
  const [one, two] = await Promise.all([call('find', 'rope'), call('find', 'rope')]);
  expect(one).toEqual(two);
  expect(one.code).toBe(0);
});
