import { spawnSync } from 'node:child_process';
import { readdirSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { spawn } from '../../../command/programs.ts';
import { fresh } from './fresh.ts';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';
const OPEN = 'studio/departments/production/open';
const BACK = `${OPEN}/look-backs/rope.md`;
const PAGE = 'studio/departments/sound/handbook/ropes.md';
const BEGUN = '- 2026-12-02 14:00 | rope | harbour/first-boat | sound\n';
const whole = (happened: string): string => `# rope\n\n1. **What happened:** ${happened}\n2. **Changed:** changed: \`${PAGE}\`\n\n`
  + 'Nothing won: there was no time to keep anything of it.\n\nWe learned that a rope creaks, so from now on we let it.\n';

it('a piece is handed in with what really changed, and the next one needs its own look-back', async () => {
  const { call, put, read, root } = studio({ run: spawn });
  put(`${OPEN}/begun.md`, BEGUN);
  put(BACK, whole('it went well.'));
  put(PAGE, 'A rope creaks before it goes tight.\n');
  const handed = await call('hand-in', 'rope', FILM);
  expect(handed.out).toContain(`\nchanged: ${PAGE}\n`);
  const [file] = readdirSync(join(root, `${OPEN}/hand-ins`));
  expect(file).toBe('2026-12-02-160000-rope.json');
  expect(JSON.parse(read(`${OPEN}/hand-ins/${file}`))).toMatchObject({ job: 'rope', files: [{ path: FILM }], learned: 'We learned that a rope creaks, so from now on we let it.', nothingWon: 'there was no time to keep anything of it.' });
  expect((await call('hand-in')).out).toBe(`2026-12-02 16:00  rope: ${FILM}\n  We learned that a rope creaks, so from now on we let it.`);
  expect((await call('hand-in', 'rope', FILM)).err).toContain('the look-back is older than this piece');
});

it('says no while the look-back is the empty form', async () => {
  const { call, put } = studio({ run: spawn });
  put(`${OPEN}/begun.md`, BEGUN);
  await call('look-back', 'rope');
  expect(await call('hand-in', 'rope', FILM)).toMatchObject({ code: 1, err: 'Not handed in:\n- the look-back is still the empty form' });
});

describe.each([['with git', true], ['without git', false]])('%s', (_, git) => {
  const [PIECE, HANDBOOK, LOOKED_BACK, CARD] = ['studio/output/harbour/first-boat/tilt-1.png', 'studio/departments/motion/handbook/a-fall.md', `${OPEN}/look-backs/fall.md`, 'studio/stock/matter/mud/card.md'];
  const LEARNED = 'We learned that a heavy thing lands on one end, so from now on every fall has two moments.';
  const NOTE = 'The boat falls, a first try; the mud is a stand-in', SIX = Array<string>(6).fill('I looked at it whole and twice');
  const lookBack = ({ happened = 'It landed flat, like a door.', changed = `changed: \`${HANDBOOK}\``, won = 'Won: mud that keeps the print of the hull -> kept: `stock/matter/mud`', last = LEARNED } = {}): string =>
    `# fall\n\n1. **What happened:** ${happened}\n2. **Changed:** ${changed}\n\n${won}\n\n${last}\n`;

  async function begun() {
    const made = await fresh({ run: spawn });
    const { root, put, old, yes, no } = made;
    const run = (...words: string[]): void => {
      const { status, stderr } = spawnSync('git', ['-C', root, '-c', 'user.name=x', '-c', 'user.email=x@example.org', '-c', 'core.autocrlf=false', ...words],
        { encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: '2001-01-01T09:00:00', GIT_AUTHOR_DATE: '2001-01-01T09:00:00' } });
      if (status) throw new Error(stderr);
    };
    const commit = (): void => { if (git) { run('add', '-A'); run('commit', '-qm', 'x'); } };
    put(HANDBOOK, '# A fall\n\nIt lands at once.\n');
    put(PIECE, 'one');
    if (git) run('init', '-q');
    commit();
    old(HANDBOOK);
    await yes('begin', 'fall', '-', 'motion');
    return {
      ...made, commit,
      learn: (): void => { put(HANDBOOK, '# A fall\n\nOne end lands first.\n'); put(CARD, '---\nwhat: mud that keeps a print\n---\n# Mud\n'); },
      refused: async (wanted: string): Promise<void> => expect(await no('hand-in', 'fall', PIECE)).toContain(wanted),
    };
  }

  it('what keeps the door shut', async () => {
    const { put, yes, learn, refused } = await begun();
    await refused('no look-back of this job');
    put(LOOKED_BACK, lookBack());
    await refused('names no file that was really changed');
    await refused('nothing new stands where it says');
    learn();
    put(LOOKED_BACK, lookBack({ last: 'We learned a lot.' }));
    await refused('lacks its last sentence');
    put(LOOKED_BACK, lookBack({ won: '' }));
    await refused('what did you win?');
    put(LOOKED_BACK, lookBack());
    const said = await yes('hand-in', 'fall', PIECE);
    for (const wanted of [LEARNED, HANDBOOK, 'mud that keeps the print', CARD]) expect(said).toContain(wanted);
  });

  it('only what the next maker is handed counts as changed', async () => {
    const { put, learn, refused } = await begun();
    learn();
    for (const name of ['studio/departments/motion/journal.md', `${OPEN}/a-page.md`, 'studio/output/harbour/fall.py']) {
      put(name, 'changed');
      put(LOOKED_BACK, lookBack({ changed: `changed: \`${name}\`` }));
      await refused('names no file that was really changed');
    }
  });

  it('what was won may be a picture', async () => {
    const { put, yes, learn } = await begun();
    learn();
    const proof = put('studio/stock/matter/mud/proof.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe]));
    put(LOOKED_BACK, lookBack({ won: `Won: mud that keeps the print of the hull -> kept: \`${proof}\`` }));
    const said = await yes('hand-in', 'fall', PIECE);
    expect(said).toContain('proof.png');
    expect(said).not.toContain('\ufffd');
  });

  it('nothing new and nothing won is taken with a reason', async () => {
    const { put, yes, refused } = await begun();
    put(LOOKED_BACK, lookBack({ changed: 'Nothing new', won: 'Nothing won: all fine' }));
    await refused('names no file');
    put(LOOKED_BACK, lookBack({ changed: '\nNothing new: the page on falls was right in every single point of it', won: 'Nothing won: it is the same fall as before, only slower at its end' }));
    await yes('hand-in', 'fall', PIECE);
  });

  it('each piece needs a look-back and a change of its own', async () => {
    const { root, put, yes, no, learn, refused } = await begun();
    learn();
    put(LOOKED_BACK, lookBack());
    await yes('hand-in', 'fall', PIECE);
    const before = Date.now() / 1000 - 5;
    utimesSync(join(root, LOOKED_BACK), before, before); // two files of one moment have one time
    const second = put('studio/output/b.png', 'two');
    expect(await no('hand-in', 'fall', second)).toContain('older than this piece');
    put(LOOKED_BACK, `${lookBack()}\n`);
    await refused('names no file that was really changed');
    put(HANDBOOK, '# A fall\n\nOne end lands first, and the other a fifth of a second later.\n');
    await yes('hand-in', 'fall', second);
  });

  it('they get only what was handed in, and hear nothing of it', async () => {
    const { put, read, yes, no, learn } = await begun();
    expect(await no('sent', PIECE, NOTE)).toContain('not handed in');
    learn();
    put(LOOKED_BACK, lookBack());
    await yes('hand-in', 'fall', PIECE);
    expect(await no('sent', PIECE, NOTE)).toContain('gate');
    await yes('gate', 'show', PIECE, ...SIX);
    expect(await yes('sent', PIECE, NOTE) + read('studio/verdicts/sent.md')).not.toContain('We learned');
    put(PIECE, 'another');
    expect(await no('sent', PIECE, NOTE)).toContain('another file now');
  });

  it('the director hears of it until the review', async () => {
    const { put, yes, no, learn } = await begun();
    learn();
    put(LOOKED_BACK, lookBack());
    expect(await no('gate', 'review', 'fall', ...SIX)).toContain('nothing of this job was handed in');
    await yes('hand-in', 'fall', PIECE);
    expect(await yes('clock')).toContain('YOU HAVE NOT REVIEWED');
    expect(await yes('hand-in')).toContain(LEARNED);
    expect(await yes('hand-in', 'fall')).toContain(HANDBOOK);
    await yes('want', 'fall', 'I want one end to land first.');
    put('studio/departments/motion/journal.md', '# Journal\n\nWe can let a boat fall.\n');
    await yes('gate', 'review', 'fall', ...SIX);
    expect(await yes('clock')).not.toContain('YOU HAVE NOT REVIEWED');
  });

  it.runIf(git)('git tells the difference, and a page that was only touched is not changed', async () => {
    const { put, read, yes, learn, refused, commit, root } = await begun();
    learn();
    put(LOOKED_BACK, lookBack());
    commit(); // long ago, for git: only the day of the commit counts
    utimesSync(join(root, HANDBOOK), new Date(), new Date());
    await refused('names no file');
    put(HANDBOOK, '# A fall\n\nOne end lands first, then the other.\n');
    put(CARD, '---\nwhat: mud that keeps a print for long\n---\n# Mud\n');
    await yes('hand-in', 'fall', PIECE);
    const [kept] = readdirSync(join(root, `${OPEN}/hand-ins`));
    expect(JSON.parse(read(`${OPEN}/hand-ins/${kept}`)).changed[0].diff).toContain('-One end lands first.\n+One end lands first, then the other.');
  });
});
