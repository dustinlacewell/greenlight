import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { World } from '../../../command/command.ts';
import { spawn } from '../../../command/programs.ts';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-3.mp4';
const PAGE = 'studio/output/harbour/first-boat/tilt-3.seen.md';
const ANSWER = 'A boat lies in the mud, a rope goes tight and it tips over to one side, slowly. It is about the tide that goes away. I was never lost.';
const readMe = (out: string): string => readFileSync(/Read (\S+) and/.exec(out)![1], 'utf8');

function sealed(world: Partial<World> = {}) {
  const made = studio(world);
  const sight = async (...words: string[]) => made.call('first-sight', FILM, ...words);
  made.put('greenlight.json', JSON.stringify({ name: 'Low tide', strangers: 2 }));
  return { ...made, sight, seal: () => sight('meant', 'A boat tips over', 'the water', 'the lamp') };
}

it('seals what was meant before the film is there, and asks for the film', async () => {
  const { seal, sight, read } = sealed();
  expect((await sight('meant', 'word '.repeat(41), 'a', 'b')).err).toContain('41 words.');
  expect(await seal()).toMatchObject({ code: 0, out: `Sealed in ${PAGE}` });
  expect(read(PAGE)).toContain('- meant: A boat tips over\n- before it: the water\n- after it: the lamp\n- sealed: 2026-12-02 16:00, before the film was made\n');
  expect((await sight()).out).toBe('Sealed. The film is not there yet.');
  expect((await sight('show')).err).toBe(`${FILM}: no such file.`);
});

it('leaves the page as it is where ffmpeg is missing', async () => {
  const { seal, sight, put, read } = sealed();
  put(FILM, 'a film');
  await seal();
  const before = read(PAGE);
  expect(await sight('show')).toMatchObject({ code: 1, err: expect.stringContaining('ffprobe is not installed') });
  expect(read(PAGE)).toBe(before);
});

describe.skipIf(spawnSync('ffmpeg', ['-version']).status !== 0)('with a film', () => {
  it('goes from the strangers over the reader to the word of the director', async () => {
    let piped = '';
    const { seal, sight, read, root } = sealed({ run: spawn, input: async () => piped });
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=160x90:r=24:d=1', '-pix_fmt', 'yuv420p', join(root, FILM)]);
    await seal();
    const shown = await sight('show');
    expect(shown.out).toContain('Ask 2 strangers, each alone');
    expect(readMe(shown.out)).toMatch(/look-\w+\/1\.jpg {2}\(twelve moments, at 0:00\.0/);
    expect(readMe(shown.out)).not.toMatch(/tilt|A boat tips/);

    expect((await sight('said')).err).toBe('There is no answer in it.');
    piped = 'a boat';
    expect((await sight('said')).err).toBe('That is no whole answer.');
    piped = `# ${ANSWER}`;
    expect((await sight('said')).out).toBe('1 of 2 written down.');
    const last = await sight('said');
    expect(readMe(last.out)).toContain(`MEANT: A boat tips over\n\nPERSON 1\n${ANSWER}\n\nPERSON 2\n`);
    expect((await sight('said')).err).toContain('that is all of them');
    expect((await seal()).err).toContain('change the film');

    piped = 'They all saw it, I think.';
    expect((await sight('judged')).err).toContain('The reader must end with a line');
    expect(read(PAGE)).not.toContain('verdict');
    piped = 'WORD: partly\nNOBODY SAW: the rope';
    expect(await sight('judged')).toMatchObject({ code: 1, out: expect.stringContaining('Strangers saw only a part (nobody saw: the rope).') });
    expect((await sight('show')).err).toContain('Nobody is asked until the answer pleases');
    expect((await sight('goes', 'it', 'must')).err).toContain('whole sentence');
    expect(await sight('goes', 'the rope comes in the next piece')).toMatchObject({ code: 0, out: 'It may go to the patron.' });
  });
});
