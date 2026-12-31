/** A whole small life of one piece, called as an agent calls it: in the usual folders, and where they lie elsewhere with the settings outside. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { fresh, FILM, LOOKED, SHOWN } from './fresh.ts';

const PIECE = 'harbour/first-boat';
const SAW = 'A boat stands in the mud, a rope pulls tight, and then the boat lies down slowly on its side while nobody is there to see it.';
const withFilms = spawnSync('ffmpeg', ['-version']).status === 0;

describe.each([['the usual folders', false], ['folders that lie elsewhere', true]])('%s', (_, elsewhere) => {
  const begin = (world = {}) => fresh(world, elsewhere);

  it('a fresh production says what comes next, and nobody begins before the film is known', async () => {
    const { yes, no, change, piece, there } = await begin();
    expect(await yes('place')).toContain('Everything is in its place');
    expect(await yes('clock')).toContain('greenlight new piece opening/');
    if (elsewhere) expect(there('../studio/departments')).toBe(false);
    change('studio/vision/the-work.md', 'The sea goes out and does not come back.', 'FILL THIS IN');
    await piece();
    expect(await no('begin', 'boat-fall', PIECE, 'motion')).toContain('Nobody has said yet');
  });

  it('a long list is cut in the clock, and says so', async () => {
    const { put, yes } = await begin();
    put('studio/vision/notes.md', `# Notes\n\n${Array.from({ length: 20 }, (_, k) => `- [ ] 2027-03-02 14:${String(k).padStart(2, '0')} | film | Wish ${k}\n`).join('')}`);
    const [short, whole] = [await yes('clock'), await yes('clock', '--all')];
    expect([short, whole].map((said) => said.match(/Wish/g)!.length)).toEqual([12, 20]);
    expect(short).toContain('and 8 more');
  });

  it.skipIf(!withFilms)('from the first word to the answer to their verdict', async () => {
    let answer = '';
    const { yes, no, piece, handed, put, change, read, root } = await begin({ run: spawn, input: async () => answer });
    await piece();
    await yes('board', 'add', 'boat-fall', PIECE, 45, 'the fall in grey');
    const whole = await handed('boat-fall', PIECE, 'motion');
    for (const wanted of ['The sea goes out', 'A rope goes tight', 'What pushes', 'weight.md', 'greenlight look-back boat-fall']) expect(whole).toContain(wanted);

    expect(await yes('room', PIECE, 'say', 'motion', 'sound: the hull touches at second two')).toContain('said in ');
    expect(await yes('room', PIECE, 'hear', 'sound', '--called', '--wait', 0)).toContain('second two');
    await no('room', PIECE, 'hear', 'sound', '--called', '--wait', 0);

    const shut = await no('gate', 'review', 'boat-fall', ...LOOKED);
    for (const wanted of ['wanted nothing', 'nothing of this job was handed in', 'no look-back', 'journal']) expect(shut).toContain(wanted);
    await yes('want', 'boat-fall', 'I want the rope to sing before anybody sees it.');
    mkdirSync(join(root, 'studio/output/harbour/first-boat'), { recursive: true });
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);

    // what was learned
    const back = 'studio/departments/production/open/look-backs/boat-fall.md';
    await yes('look-back', 'boat-fall');
    expect(await no('look-back', 'boat-fall') + await no('gate', 'review', 'boat-fall', ...LOOKED)).toContain('empty form');
    put('studio/departments/motion/handbook/one-end-first.md', '---\nwhat: how a heavy thing lands\nstate: argued\nbasis: seen\nfrom: boat-fall, Low Tide\n---\n# One end first\n\nA heavy thing never lands all at once.\n');
    change(back, '**What happened:**', '**What happened:** The hull landed flat, like a door.');
    change(back, 'What is different for the next maker? Name the file: a page, a check or a tool.', 'changed: `motion/handbook/one-end-first.md`');
    change(back, 'one line each, `- [ ] DEPARTMENT: what and why`', '\n- [ ] sound: spread the blow over a fifth of a second');
    change(back, 'We learned ..., so from now on ...', 'We learned that a heavy thing lands on one end, so from now on every fall has two moments.');
    put('studio/stock/matter/hull/card.md', '# A hull that lands on one end\n');
    change(back, 'Won: ... -> kept: ...', 'Won: a hull that lands on one end first -> kept: `stock/matter/hull`');
    change('studio/departments/motion/journal.md', 'NOBODY HAS WRITTEN HERE YET', 'Written by the first maker');
    await yes('look-back', 'boat-fall');
    expect(await handed('boat-blow', PIECE, 'sound')).toContain('spread the blow');

    // through the gates to them
    const note = 'The boat falls, a first try; the mud is a stand-in';
    expect(await no('sent', FILM, note)).toContain('not handed in');
    await yes('hand-in', 'boat-fall', FILM);
    await yes('gate', 'review', 'boat-fall', ...LOOKED);
    await yes('board', 'boat-fall', 'back');
    expect(await no('sent', FILM, note)).toContain('greenlight gate show');
    expect(await no('gate', 'show', FILM, 'NO: I have not watched it yet', ...SHOWN.slice(1))).toContain('SHUT');
    await yes('gate', 'show', FILM, ...SHOWN);
    expect(await no('sent', FILM, note)).toContain('first-sight');
    await yes('first-sight', FILM, 'meant', 'A boat falls over in the mud.', 'fog on the quay', 'all the boats');
    await yes('first-sight', FILM, 'show');
    answer = SAW;
    for (let k = 0; k < 3; k++) expect(await yes('first-sight', FILM, 'said')).toContain('of 3');
    answer = 'All saw it.\nWORD: same\nNOBODY SAW: nothing';
    await yes('first-sight', FILM, 'judged');
    await yes('sent', FILM, note);
    expect(await yes('sent')).toContain(FILM);

    // and their answer back
    const words = 'The fall is good. It could be slower at the end.';
    await yes('verdict', FILM, 'liked', words, '--about', 'motion');
    expect(await handed('boat-fall-2', PIECE, 'motion')).toContain(words);
    const sign = (await yes('clock')).split('\n').find((line) => line.includes(words))!.trim().split(' ')[0];
    await yes('answer', sign, 'the last second is half as fast now');
    expect(await yes('clock')).not.toContain(words);
    expect(read('studio/verdicts/harbour.md')).toContain('half as fast');

    // another film under the same name
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=red:s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);
    expect(await no('sent', FILM, 'The boat falls, a second try, still rough')).toContain('another');
  }, 60_000);

  it('a job that is put down is neither late nor forgotten', async () => {
    const { yes, piece, read, change } = await begin();
    await piece();
    await yes('board', 'add', 'boat-fall', PIECE, 45, 'the fall in grey');
    const board = 'studio/departments/production/open/board.md';
    change(board, /\d{4}-\d\d-\d\d \d\d:\d\d/.exec(read(board))![0], '2020-01-01 10:00');
    expect(await yes('clock')).toContain('LATE');
    await yes('board', 'boat-fall', 'parked');
    const said = await yes('clock');
    expect(said).not.toContain('LATE');
    expect(said).toContain('TO GO ON: greenlight board JOB "at work"\n  boat-fall');
    expect(await yes('board')).toContain('parked: the fall in grey');
    await yes('board', 'boat-fall', 'at work');
    expect(await yes('board')).not.toContain('LATE');
  });

  it('a maker is handed the rules of the house and the pages that greenlight.json names, whole', async () => {
    const { piece, put, settle, handed } = await begin();
    await piece();
    put('studio/departments/production/handbook/house-rules.md', '# Rules\n\nTwo threads and no more.\n');
    put('studio/vision/the-bar.md', `# The bar\n\n${'It must be better. '.repeat(1200)}`);
    expect(await handed('boat-fall', PIECE, 'motion')).not.toContain('must be better. It');
    settle({ read_whole: ['the-bar.md'] });
    const whole = await handed('boat-fall', PIECE, 'motion');
    for (const wanted of ['Two threads', 'must be better. It']) expect(whole).toContain(wanted);
  });

  it('a maker is handed a list of what the department has for the task, and what holds for this film alone', async () => {
    const { piece, put, handed, at, no } = await begin();
    await piece();
    put('studio/departments/motion/finds.md', '---\nwhat: what we found in old films about slow falls\n---\n# Finds\n');
    put('studio/departments/motion/techniques/falls/slow.md', '# Slow falls\n\nA slow fall has two moments and a rest.\n');
    put('studio/departments/motion/techniques/kites.md', '# Kites\n\nPaper that pulls at a string all day.\n');
    const home = at('studio/departments/motion');
    const slow = await handed('boat-tilt', PIECE, 'motion', '--for', 'a slow fall');
    for (const wanted of ['MATERIALS OF motion', `- ${home}/finds.md:1  what we found in old films about slow falls`, `- ${home}/techniques/falls/slow.md:3  Slow falls`]) expect(slow).toContain(wanted);
    expect(slow).not.toContain('kites.md');
    expect(slow).not.toContain('NOBODY HAS WRITTEN'); // an empty journal is no material

    put('studio/vision/departments/motion.md', '---\nwhat: motion here\nstate: argued\nbasis: argued\nfrom: x\n---\n# Motion\n\nNo boat that falls ever bounces here.\n');
    expect(await handed('boat-fall', PIECE, 'motion')).toContain(`- ${at('studio/vision/departments/motion.md')}:9  Motion: No boat that falls ever bounces here.`);
    expect(await handed('two', PIECE, 'sound')).not.toContain('ever bounces');
    put('studio/vision/departments/tailors.md', 'x');
    expect(await no('place')).toContain('tailors.md speaks to a department that does not exist');
  });

  it('programs of the production speak in the clock and at the gate', async () => {
    const { put, settle, yes } = await begin({ run: spawn });
    put(FILM, 'a film');
    put('say.mjs', 'console.log("the tide is late", ...process.argv.slice(2))');
    const node = `"${process.execPath.replaceAll('\\', '/')}" say.mjs`;
    settle({ also: { clock: { 'THE TIDE': node, BROKEN: 'no-such-program' }, show: [`${node} {file}`] } });
    const said = await yes('clock');
    expect(said).toContain('THE TIDE\n  the tide is late');
    expect(said).toContain('did not run');
    expect(await yes('gate', 'show', FILM)).toContain(`the tide is late ${FILM}`);
  });

  it('the review looks at the journal and the exam', async () => {
    const { piece, put, old, yes, no } = await begin();
    await piece();
    put('studio/departments/motion/journal.md', '# Journal\n\nWe can let a boat fall.\n');
    old('studio/departments/motion/journal.md');
    for (const k of [0, 1, 2]) await yes('begin', `fall-${k}`, PIECE, 'motion');
    const said = await no('gate', 'review', 'fall-2', ...LOOKED);
    expect(said).toContain('nobody touched the journal');
    expect(said).toContain('never sat its exam');
    put('studio/departments/motion/exam/exam.md', '# Exam\n\n| job | when | mark |\n|---|---|---|\n| fall-2 | 2099-03-02 | 3 |\n');
    expect(await no('gate', 'review', 'fall-2', ...LOOKED)).not.toContain('its exam');
  });

  it('what they said is found wherever it was written down, and what is older than `since` is not asked for', async () => {
    const { piece, put, yes, handed, read, settle } = await begin();
    await piece();
    put(FILM, 'a film');
    put('studio/verdicts/water.md', `# Verdicts\n\n## Tilt\n- **the work:** \`${FILM}\`\n- **words:** "More mud." (2027-03-02 14:05; on the phone)\n- **verdict:** mixed\n`);
    await yes('new', 'piece', 'harbour/quay', 'Fog and a lamp on the quay.');
    const lamp = put('studio/output/harbour/quay/1.png', 'x');
    put('drawn.png', 'x');
    await yes('verdict', lamp, 'loved', 'This lamp.', '--by', 'at the table', '--picture', 'drawn.png');
    await yes('verdict', lamp, '--heart');
    const [here, there] = [await yes('heard', PIECE), await yes('heard', 'harbour')];
    expect(here).toContain('More mud');
    expect(here).not.toContain('This lamp');
    for (const wanted of ['This lamp', 'drawn.png']) expect(there).toContain(wanted);
    expect(read('studio/verdicts/harbour.md')).toContain('at the table');
    const whole = await handed('boat-fall', PIECE, 'motion');
    expect(whole.indexOf('More mud')).toBeGreaterThan(-1);
    expect(whole.indexOf('More mud')).toBeLessThan(whole.indexOf('ELSEWHERE'));
    expect(await yes('heard')).toContain('unchanged');
    put(lamp, 'y');
    expect(await yes('heard')).toContain('CHANGED');

    expect(await yes('clock')).toContain('More mud');
    settle({ since: '2099-01-01 09:00' });
    expect(await yes('clock')).not.toContain('More mud');
    expect(await yes('heard', PIECE)).toContain('More mud');
  });

  it('the maker is shown what they drew on this piece, and not on another', async () => {
    const { piece, put, handed } = await begin();
    await piece();
    put('studio/vision/notes.md', `# Notes\n\n- [ ] 2027-03-02 14:09 | ${PIECE} | What is this? {marked studio/vision/marks/harbour-first-boat/a.png}\n- [ ] 2027-03-02 14:10 | harbour/quay | Not for the boat\n`);
    put('studio/verdicts/harbour.md', `# Verdicts\n\n## Tilt\n- **the work:** \`${FILM}\`\n- **words:** "Like this." (2027-03-02 14:05; typed in the site)\n- **pictures:** {picture studio/vision/marks/first-boat/b.jpg}\n- **verdict:** liked\n`);
    const whole = await handed('boat-fall', PIECE, 'motion');
    for (const wanted of ['harbour-first-boat/a.png', 'first-boat/b.jpg']) expect(whole).toContain(wanted);
    expect(whole).not.toContain('Not for the boat');
  });

  it('an area, and a folder below a piece, can talk and be worked at', async () => {
    const { piece, yes, no, handed, root, at } = await begin();
    await piece();
    mkdirSync(join(root, at('studio/areas/harbour/first-boat/rope')));
    for (const where of ['harbour', `${PIECE}/rope`]) {
      await yes('room', where, 'say', 'light', 'One lamp for all of it');
      expect(await yes('room', where, 'read')).toContain('One lamp');
    }
    expect(await handed('rope-sound', `${PIECE}/rope`, 'sound')).toContain('A rope goes tight');
    await no('room', '-', 'read');
    expect(await yes('place')).toContain('Everything is in its place');
  });

  it('a folder that is no piece needs no row', async () => {
    const { piece, yes, no, settle, root, at } = await begin();
    await piece();
    mkdirSync(join(root, at('studio/areas/harbour/sketches')));
    expect(await no('place')).toContain('harbour/sketches has no row');
    settle({ not_pieces: ['sketches'] });
    await yes('place');
  });

  it('a question waits in the clock, and hearts may be kept beside the areas', async () => {
    const { put, yes, root, settle } = await begin();
    await yes('ask', 'Does the sea come back at the end?', 'Never', 'In the last picture', '--pick', 1);
    for (const typed of ['ask', 'clock']) expect(await yes(typed)).toContain('Does the sea come back');
    put(FILM, 'a film');
    settle({ paths: { ...(elsewhere ? { vision: 'film', areas: 'slate', verdicts: 'film/verdicts', departments: 'crew', in_this_film: 'crew-here' } : {}), shared_output: 'studio/kept' } });
    await yes('verdict', FILM, '--heart');
    writeFileSync(join(root, FILM), 'changed later'); // in place, as ffmpeg does
    const [copy] = readdirSync(join(root, 'studio/kept/hearts'));
    expect(readFileSync(join(root, 'studio/kept/hearts', copy), 'utf8')).toBe('a film');
  });

  it('what is swept: old scratch, but no film that lies in the film of the owner', async () => {
    const { put, old, yes, there } = await begin();
    const names = ['cache/old.png', 'cache/new.png', 'cache/stands.mp4', 'cache/other.mp4'];
    for (const name of names) { put(name, 'x'); if (name !== 'cache/new.png') old(name); }
    put('studio/vision/cut.json', JSON.stringify({ version: 2, scenes: [{ id: 'one', name: 'One', clips: [{ id: 'a', shot: 'a' }] }], stands: { a: 'cache/stands.mp4' } }));
    await yes('sweep');
    expect(names.map(there)).toEqual([true, true, true, true]);
    await yes('sweep', '--do');
    expect(names.map(there)).toEqual([false, true, true, false]);
  });
});

it.skipIf(!withFilms)('a production has its own words for strangers', async () => {
  const { put, yes, root } = await fresh({ run: spawn });
  put(FILM, '');
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);
  put('studio/departments/production/checks/strangers.md', '# Words\n\n## First sheet\nWhat is on {files}, neighbour? {really}\n\n## How to ask\nThe woman at the kiosk\n');
  const said = await yes('first-sight', FILM, 'look');
  expect(said).toContain('kiosk');
  expect(readFileSync(/Read (\S+) and/.exec(said)![1], 'utf8')).toContain('neighbour? {really}');
});
