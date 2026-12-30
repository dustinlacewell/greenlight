import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const there = { run: () => ({ status: 0, stdout: new Uint8Array(), stderr: new Uint8Array() }) };

it('names what the pages say and is not there', async () => {
  const { call, put, root } = studio(there);
  put('studio/areas/harbour/the-way-through.md', '| piece | name | seconds | state | what happens |\n|---|---|---|---|---|\n| gone | G | 3 | done | x |\n| later | L | 3 | planned | x |\n| quay | Q | 3 | Loved | x |\n');
  put('studio/masters/boat.md', '# Boat\nprogram: code/boat.py\n\n## Must be there\n1. a hull\n');
  put('studio/words.md', '## Things\n\n| thing | also | see | first |\n|---|---|---|---|\n| boat | | rope | nothing.md |\n');
  rmSync(join(root, 'studio/vision/the-work.md'));
  const { code, out } = await call('place');
  expect(code).toBe(1);
  for (const line of [
    'studio/areas/harbour/the-way-through.md says gone is done, and it has no folder',
    'studio/areas/harbour/the-way-through.md: `Loved` is no state of quay. There are: planned, concept, test, shown, loved, done, dropped',
    'the piece harbour/first-boat has no row in studio/areas/harbour/the-way-through.md',
    'the area `harbour` has no place in the order of the film: studio/vision/the-work.md, "1. harbour: ..."',
    'the master boat names code/boat.py, and it is not there',
    'studio/words.md sends people to nothing.md, and it is not there',
    'studio/words.md: boat points to `rope`, and that has no line',
  ]) expect(out).toContain(line);
  expect(out).not.toContain('says later');
});

it('asks for the heads only when told, and says which program is missing', async () => {
  const { call, put } = studio();
  put('studio/knowledge/tides/bare.md', 'words and no head');
  expect((await call('place')).out).not.toContain('bare.md');
  const { out } = await call('place', '--heads');
  expect(out).toContain('studio/knowledge/tides/bare.md has no head');
  expect(out).toContain('note: ffmpeg is not installed');
});
