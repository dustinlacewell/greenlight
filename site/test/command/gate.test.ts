import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { Run } from '../../../command/programs.ts';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-2.mp4';
const GOOD = 'I saw it whole at full size';
const bytes = (words: string) => new TextEncoder().encode(words);

it('asks, and writes the answers down on top', async () => {
  const { call, read } = studio();
  expect((await call('gate')).out).toMatch(/^gates: start, .*review.*\ngreenlight gate GATE asks$/);
  expect(await call('gate', 'none')).toMatchObject({ code: 1 });
  const asked = (await call('gate', 'hour')).out.split('\n');
  const answers = asked.map(() => GOOD);
  expect(await call('gate', 'hour', '12-02-16', ...answers)).toMatchObject({ code: 0, out: 'hour 12-02-16: open' });
  expect(await call('gate', 'hour', '12-02-17', 'NO: nobody looked at it', ...answers.slice(1))).toMatchObject({ code: 1, out: 'hour 12-02-17: SHUT at 1. Mend it, then answer again.' });
  expect(read('studio/departments/production/open/gates.md')).toMatch(/# Gates\n\n## 2026-12-02 16:00 \| hour \| 12-02-17 \| shut\n1\. NO: nobody looked at it\n[^#]*\n\n## 2026-12-02 16:00 \| hour \| 12-02-16 \| open\n/);
  expect(await call('gate', 'hour', '12-02-18', 'yes')).toMatchObject({ code: 1, err: `${asked.length} questions, 1 answers\nanswer 1 says nothing: name what was seen, where, or how much` });
});

it('the review stays shut until the maker began, wanted, handed in and kept the journal', async () => {
  const { call, put, read } = studio();
  const open = 'studio/departments/production/open';
  const review = async (job: string) => (await call('gate', 'review', job, ...(await call('gate', 'review')).out.split('\n').map(() => GOOD)));
  expect((await review('rope')).err).toBe('the maker of rope never ran `greenlight begin`, so the vision, the place and the craft were not read');
  put(`${open}/begun.md`, `${read(`${open}/begun.md`)}- 2026-12-02 14:30 | rope | harbour | sound\n`);
  expect((await review('rope')).err).toBe(`the maker wanted nothing of their own: greenlight want rope "I want ..."
nothing of this job was handed in: greenlight hand-in rope FILE
no look-back of this job: greenlight look-back rope
the journal of sound is still empty: studio/departments/sound/journal.md`);
  put('studio/vision/wants.md', '- [ ] 2026-12-02 14:40 | rope | I want fog\n');
  put('studio/departments/sound/journal.md', 'What we are after: weight.\n');
  put(`${open}/hand-ins/2026-12-02-155000-rope.json`, JSON.stringify({ job: 'rope', at: '2026-12-02 15:50', files: [], changed: [], learned: '' }));
  expect(await review('rope')).toMatchObject({ code: 0, out: 'review rope: open' });
});

it('the show asks the programs of the production, else the one of ours', async () => {
  const called: string[][] = [];
  const run: Run = (program, args, how) => { called.push([program, ...args, how?.folder ?? '']); return { status: 0, stdout: bytes('it is dark\r\n\n'), stderr: bytes('') }; };
  const { call, put, read, root } = studio({ run });
  put('greenlight.json', JSON.stringify({ ...JSON.parse(read('greenlight.json')), also: { show: ['look --at "{file}" \'a b\''] } }));
  expect((await call('gate', 'show', join(root, FILM))).out).toMatch(/\n\nWhat the machines see in it:\nit is dark$/);
  expect(called).toEqual([['look', '--at', FILM, 'a b', root]]);
  expect((await call('gate', 'show', 'studio/output/harbour/first-boat/first-sheet.png')).out).toMatch(/It is no film: look at it at its full size\.$/);
  expect(await studio().call('gate', 'show', FILM)).toMatchObject({ code: 1, err: 'ffprobe is not installed, and this command needs it. It comes with ffmpeg' });
});
