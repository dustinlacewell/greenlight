import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PIECE = 'harbour/first-boat';
const BEGUN = 'studio/departments/production/open/begun.md';
const COPY = 'cache/greenlight/begin/boat.txt';
const titles = (text: string): string[] => [...text.matchAll(/^===== (.*) =====$/gm)].map((m) => m[1]);

it('hands the maker the vision, the place, their words and the department, in this order, and keeps a copy', async () => {
  const { call, read, put } = studio();
  put('studio/masters/boat.md', '# Boat\nplaces: film\n\n## Must be there\n1. a hull\n');
  put('studio/departments/production/open/look-backs/old.md', '- [ ] sound: hear the rope\n- [ ] sound and light: for two\n');
  const { code, out } = await call('begin', 'boat', PIECE, 'sound');
  expect(code).toBe(0);
  const text = out.slice(out.indexOf('\n\n') + 2);
  expect(out).toMatch(new RegExp(`^${text.split(/\s+/).filter(Boolean).length} words\\.`));
  expect(read(COPY)).toBe(`${text}\n`);
  const wanted = ['THE VISION: the-work', 'THE WAY THROUGH harbour', 'WHAT IS WON HERE AND MUST STAY', 'WHAT STANDS ALREADY', 'THE MASTER boat',
    'WHAT THE OWNER SAID HERE, NEWEST FIRST', 'NOTES OF THE OWNER, NEWEST FIRST (open every picture that is named)', `THE PIECE ${PIECE}`, 'YOUR DEPARTMENT: sound',
    'OTHERS ASK THIS OF YOUR DEPARTMENT', 'THE BOARD OF YOUR SHOT', 'BEFORE YOU BEGIN', 'BEFORE YOU HAND IN'];
  expect(titles(text).filter((title) => wanted.includes(title))).toEqual(wanted);
  expect(text).toContain('hear the rope  (asked by old)');
  expect(text).not.toContain('for two');
});

it('writes down who began, lays the empty journal, and lets no name be used twice', async () => {
  const { call, read, root } = studio();
  await call('begin', 'boat', PIECE, 'sound', 'light');
  expect(read(BEGUN).endsWith(`- 2026-12-02 16:00 | boat | ${PIECE} | sound light\n`)).toBe(true);
  expect(read('studio/departments/light/journal.md')).toContain('# Journal of light\n\nNOBODY HAS WRITTEN HERE YET.');
  expect(JSON.parse(read('cache/greenlight/feed/boat.json'))).toMatchObject({ follows: [PIECE], names: ['light', 'sound'] });
  expect((await call('begin', 'boat', PIECE, 'sound')).code).toBe(0);
  expect((await call('begin', 'boat', 'harbour', 'sound')).err).toBe(`\`boat\` was the name of a job at ${PIECE}. A name is never used twice.`);
  expect(existsSync(join(root, 'studio/departments/motion/journal.md'))).toBe(false);
});

it('names only its copy where the window would cut it', async () => {
  const { call, read } = studio({ env: { BASH_MAX_OUTPUT_LENGTH: '1000' } });
  const { out } = await call('begin', 'boat', PIECE, 'sound');
  expect(out).toMatch(new RegExp(`^\\d+ words, more than a command may say here\\. Open ${COPY} and read it whole`));
  expect(read(COPY)).toContain('WHERE THINGS LIE');
});

it('writes nothing where it says no', async () => {
  const { call, read, put } = studio();
  const before = read(BEGUN);
  expect((await call('begin', 'boat', PIECE, 'sound', 'puppets')).err).toContain('No department puppets. There are: camera, ');
  put('studio/vision/the-work.md', '# The work\n\nFILL THIS IN\n');
  expect((await call('begin', 'boat', PIECE, 'sound')).err).toContain('Nobody has said yet what this film is.');
  expect(read(BEGUN)).toBe(before);
  expect((await call('begin', 'house', '-', 'production')).code).toBe(0);
});

it('lists what is relevant to the task and hands no journal over whole', async () => {
  const { call, put } = studio();
  const page = (what: string, text: string): string => `---\nwhat: ${what}\n---\n# Page\n\n${text}\n`;
  put('studio/departments/sound/techniques/ropes.md', page('how a wet rope creaks under a load', 'Pull it slowly and listen to the fibres.'));
  put('studio/departments/sound/techniques/kites.md', page('how paper hums in the wind', 'Paper hums high above the roofs of a village.'));
  put('studio/departments/sound/journal.md', '# Journal\n\n## Of ropes\n\nThe wet rope still creaks too evenly.\n\n## Of bells\n\nBells are for another day and another crew.\n');
  put('studio/stock/tool/tide-clock/card.md', page('turns the hour into the height of the water', 'It takes an hour and gives metres.'));
  put('studio/stock/tool/unused/card.md', page('folds a paper map', 'It folds along the old lines of the paper.'));
  for (const name of ['a.py', 'b.py', 'c.sh']) put(`studio/areas/harbour/quay/${name}`, "sys.path.insert(0, ROOT / 'stock' / 'tool' / 'tide-clock')\n");
  const { out } = await call('begin', 'boat', PIECE, 'sound', '--for', 'a wet rope that creaks');
  expect(out).toContain('a wet rope that creaks"\n\n===== MATERIALS OF sound =====\n');
  expect(out).toMatch(/- studio\/departments\/sound\/techniques\/ropes\.md:\d+  how a wet rope creaks under a load\n/);
  expect(out).toContain('- studio/departments/sound/journal.md:5  Of ropes: The wet rope still creaks too evenly.');
  expect(out).toContain('- studio/stock/tool/tide-clock/card.md:1  turns the hour into the height of the water');
  expect(out).toContain('- studio/stock/KIND/NAME/: ');
  for (const other of ['kites.md', 'Bells are for', 'tool/unused']) expect(out).not.toContain(other);
});

it('hands over whole only the master the task is about, and one line for the others of the place', async () => {
  const { call, put } = studio();
  put('studio/masters/boat.md', '# The boat\nplaces: film\n\n## Must be there\n1. a hull\n');
  put('studio/masters/lamp.md', '# The lamp on the quay\nplaces: harbour\n\n## Must be there\n1. a warm flame\n');
  const { out } = await call('begin', 'boat', PIECE, 'sound');
  expect(titles(out)).toContain('THE MASTER boat');
  expect(out).toContain('- studio/masters/lamp.md:1  The lamp on the quay');
  expect(out).not.toContain('a warm flame');
});

it('stays short, cuts at a section, and says where the rest stands', async () => {
  const { call, put } = studio();
  put('studio/areas/harbour/won.md', `# Won\n\n${['Mud', 'Fog', 'Rust'].map((name) => `## ${name}\n\n${'It must stay as it is. '.repeat(500)}`).join('\n\n')}\n`);
  put('studio/departments/production/handbook/house-rules.md', `# Rules\n\nTwo threads and no more.\n`);
  const { out } = await call('begin', 'boat', PIECE, 'sound');
  expect(out.length).toBeLessThanOrEqual(38_000);
  expect(out).toMatch(/\[Cut here\. The rest: studio\/areas\/harbour\/won\.md\. It tells of: [^\]]*Rust\]/);
  expect(out).toContain('Two threads and no more.');
});

it('says so where nothing was found', async () => {
  const { call } = studio();
  const { out } = await call('begin', 'xylophone', '-', 'light');
  expect(out).toContain('===== FAULTS WE KNOW =====\nNothing was found: that is a gap.');
});

it("hands the owner's words on the place over whole, and cuts other texts first", async () => {
  const { call, put } = studio();
  const notes = Array.from({ length: 12 }, (_, k) => `- [ ] 2026-12-01 12:00 | ${PIECE} | note ${k} ${'slower and darker '.repeat(40)}`).join('\n');
  put('studio/vision/notes.md', `# Notes\n\n${notes}\n`);
  put('studio/areas/harbour/won.md', `# Won\n\n${'It must stay as it is. '.repeat(1500)}\n`);
  const { out } = await call('begin', 'boat', PIECE, 'sound');
  expect(out).toContain('note 0 ');
  expect(out).toContain('note 11 ');
  expect(out).toContain('[Cut here. The rest: studio/areas/harbour/won.md');
});
