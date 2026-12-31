import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fresh } from './fresh.ts';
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

describe('in a small house that knows its boat', () => {
  const page = (what: string, body: string, title = 'A page'): string => `---\nwhat: ${what}\nstate: raw\nbasis: seen\nfrom: a test\n---\n# ${title}\n\n${body}\n`;
  const WORDS = `# Words
## Things
| thing | also called | see also | open first |
|---|---|---|---|
| boat | hull, a ship on its side | mud | masters/boat.md, stock/matter/boat |
| tone curve | film look | | stock/finish/curve |

## Signs
| what you see | likely cause | open first |
|---|---|---|
| the mud looks like plastic, too smooth | one gloss everywhere | departments/matter/handbook/wet.md |
`;
  async function house() {
    const made = await fresh();
    made.put('studio/words.md', WORDS);
    made.put('studio/masters/boat.md', page('the boat that lies down', 'Its hull presses the mud flat.', 'The boat'));
    made.put('studio/stock/matter/boat/card.md', page('a hull one can tilt', 'It tilts about its keel in the mud.'));
    made.put('studio/departments/matter/handbook/wet.md', page('how mud gets wet', '| what you see | cause |\n|---|---|\n| the mud looks like plastic | one gloss everywhere |'));
    made.put('studio/knowledge/tides.md', page('how far the sea goes out', 'Mud lies bare for six hours, and mud dries from the top.'));
    made.put('studio/departments/matter/open/old.md', page('an old try', 'We tried mud, mud and mud again.'));
    return made;
  }

  it('what stands comes before the library and before what is over', async () => {
    const said = await (await house()).yes('find', 'a', 'hull', 'in', 'the', 'mud');
    expect(said).toContain('BOAT: open masters/boat.md. then stock/matter/boat. see also mud');
    const [master, facts, over] = ['studio/masters/boat.md:', 'studio/knowledge/tides.md:', 'open/old.md:'].map((name) => said.indexOf(name));
    expect(master).toBeGreaterThan(-1);
    expect(facts).toBeGreaterThan(master);
    expect(over).toBeGreaterThan(master);
  });

  it('a sign leads to its cause and its line', async () => {
    const said = await (await house()).yes('find', 'the mud looks like plastic');
    expect(said).toContain('cause: one gloss everywhere');
    expect(said).toContain('studio/departments/matter/handbook/wet.md:11\n    the mud looks like plastic | one gloss everywhere');
  });

  it('more of one kind tells no other', async () => {
    const { yes, no } = await house();
    const said = await yes('find', 'mud', '--more', 'facts');
    expect(said).toContain('tides.md');
    expect(said).not.toContain('boat.md');
    await no('find', 'whale', '--more', 'facts');
    expect(await no('find', 'zeppelin')).toContain('ask again in other words');
  });

  it('four ask at once while 300 pages are new', async () => {
    const { put, yes } = await house();
    for (let n = 0; n < 300; n++) put(`studio/knowledge/${n}.md`, page('a page of many', 'Fog lies on the water here.'));
    const said = await Promise.all(Array.from({ length: 4 }, () => yes('find', 'fog on the water', '--more', 'facts')));
    expect(new Set(said).size).toBe(1);
    expect(said[0]).toMatch(/knowledge\/\d+\.md:/);
  });

  it('`place` checks the list of words', async () => {
    const said = await (await house()).no('place');
    expect(said).toContain('sends people to stock/finish/curve');
    expect(said).toContain('boat points to `mud`');
    expect(said).not.toContain('masters/boat.md');
  });
});
