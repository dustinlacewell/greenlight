import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { markOf } from '../../../core/store/files.ts';
import { fresh } from './fresh.ts';
import { studio } from './studio.ts';

const BOAT = '# Boat\nplaces: film\n\n## Must be there\n1. a hull\n2. a rope\n';
const PICTURE = 'studio/output/harbour/first-boat/first-sheet.png';
const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';
const readMe = (out: string): string => readFileSync(/Read (\S+) and/.exec(out)![1], 'utf8');

it('keeps a piece in the house until every thing is seen or left out with a reason', async () => {
  let answer = '';
  const { call, put } = studio({ input: async () => answer });
  put('studio/masters/boat.md', BOAT);
  expect((await call('masters', 'seen', PICTURE)).err).toBe(`First: greenlight masters shows ${PICTURE} THING[,THING]`);
  const shown = await call('masters', 'shows', PICTURE, 'boat');
  expect(readMe(shown.out)).toContain('boat 1: a hull\nboat 2: a rope');
  answer = 'boat 1 yes | the hull\r\nboat 2 weak | barely';
  expect(await call('masters', 'seen', PICTURE)).toMatchObject({ code: 1, out: 'It stays in the house:\n- boat 2 is weak: a rope' });
  expect((await call('masters', 'without', PICTURE, 'boat', '2', 'no rope')).code).toBe(1);
  expect(await call('masters', 'without', PICTURE, 'boat', '2', 'the rope lies under the water')).toMatchObject({ code: 0, out: 'Nothing is lost.' });
});

it('takes no answer that says nothing', async () => {
  let answer = '  \n';
  const { call, put } = studio({ input: async () => answer });
  put('studio/masters/boat.md', BOAT);
  await call('masters', 'shows', PICTURE, 'boat');
  expect((await call('masters', 'seen', PICTURE)).err).toBe('There is no answer in it.');
  answer = 'I see a boat.';
  expect((await call('masters', 'seen', PICTURE)).err).toBe('No line has the form "boat 1 yes | what I see".');
  expect((await call('masters', 'shows', PICTURE, 'ship')).err).toBe('No master ship. There are: boat');
});

describe.skipIf(spawnSync('ffmpeg', ['-version']).status !== 0)('of a film', () => {
  it('shows the looker large moments of it, and nothing that names it', async () => {
    const { call, put, root } = studio({ run: spawn });
    put('studio/masters/boat.md', BOAT);
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);
    const words = readMe((await call('masters', 'shows', FILM, 'boat')).out);
    expect(words.match(/look-\w+\/(1|2|steps)\.jpg/g)).toHaveLength(3);
    expect(words).not.toContain('tilt');
  });
});

describe('what was won once', () => {
  const [PIECE, WHY] = ['studio/output/harbour/quay/new.png', 'the fall is hidden behind the wall here'];
  const WON = `---\nwhat: the boat\n---\n# The boat\nplaces: harbour\nprogram:\npicture: studio/output/harbour/old.png\n\n## Must be there\n1. mud that shines\n2. one end lands first\n\n## Kept for later\n3. a lamp\n`;
  async function won() {
    let answer = '';
    const made = await fresh({ input: async () => answer });
    const { put, no, yes, root } = made;
    put('studio/output/harbour/old.png', 'old');
    put(PIECE, 'one');
    put('studio/masters/boat.md', WON);
    return {
      ...made,
      sent(): Promise<string> {
        put('studio/departments/production/open/hand-ins/1.json', JSON.stringify({ job: 'x', files: [{ path: PIECE, mark: markOf(join(root, PIECE)) }] }));
        return no('sent', PIECE, 'The boat from the quay, a first and still rough try');
      },
      seen(whole: boolean, ...lines: string[]): Promise<string> { answer = lines.join('\n'); return (whole ? yes : no)('masters', 'seen', PIECE); },
    };
  }

  it('is still there in the next piece, or that does not go out', async () => {
    const { yes, no, sent, seen, put } = await won();
    expect(await sent()).toContain('nobody looked');
    await seen(false, 'boat 1 yes | mud');
    expect(await no('masters', 'shows', PIECE, 'boat,horse')).toContain('There are: boat');
    const handed = readMe(await yes('masters', 'shows', PIECE, 'boat'));
    for (const wanted of ['boat 1: mud that shines', 'boat 2: one end', 'new.png', 'old.png']) expect(handed).toContain(wanted);
    expect(handed).not.toContain('a lamp');
    expect(await sent()).toContain('was not looked at');
    await seen(false, 'It all looks lovely, yes.');
    expect(await seen(false, 'boat 1 yes | a wet rim', 'boat 2 weak | both ends')).toContain('boat 2 is weak');
    expect(await sent()).toContain('boat 2 is weak');
    await no('masters', 'without', PIECE, 'boat', 2, 'hidden');
    await no('masters', 'without', PIECE, 'boat', 7, WHY);
    await yes('masters', 'without', PIECE, 'boat', 2, WHY);
    expect(await sent()).not.toContain('won');
    put('studio/masters/boat.md', WON.replace('\n## Kept', '3. a torn sail\n\n## Kept'));
    expect(await sent()).toContain('boat 3 was not looked at');
    await seen(true, 'boat 3 yes | a torn sail');
    put(PIECE, 'two');
    expect(await sent()).toContain('nobody looked');
  });

  it('a piece that shows none of it says why, and a house without masters is asked nothing', async () => {
    const { yes, no, sent, root } = await won();
    await no('masters', 'shows', PIECE, 'none', 'nothing');
    await yes('masters', 'shows', PIECE, 'none', 'it is an empty sheet with a word on it');
    expect(await sent()).not.toContain('won');
    rmSync(join(root, 'studio/masters/boat.md'));
    expect(await yes('masters')).toContain('no master here yet');
    await yes('new', 'master', 'fog', 'the fog on the quay'); // laid down, and nothing in it yet
    expect(await sent()).not.toContain('nobody looked');
  });

  it('is handed to every maker of its place, and `place` misses its picture', async () => {
    const { yes, no, handed, root } = await won();
    await yes('new', 'area', 'harbour', 'The sea goes out.');
    await yes('new', 'area', 'sea', 'It is gone.');
    expect(await handed('boat-fall', 'harbour', 'motion')).toContain('mud that shines');
    expect(await handed('far-sea', 'sea', 'motion')).not.toContain('mud that shines');
    expect(await yes('masters', 'harbour')).toContain('mud that shines');
    expect(await yes('masters')).toContain('2 things');
    await yes('place');
    rmSync(join(root, 'studio/output/harbour/old.png'));
    expect(await no('place')).toContain('old.png, and it is not there');
  });
});
