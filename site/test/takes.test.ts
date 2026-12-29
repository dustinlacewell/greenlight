import { describe, expect, it } from 'vitest';
import { binName, jobOf } from '../src/shot/takes.ts';
import { titleOf } from '../src/ui/title.ts';
import type { Index } from '../src/film-index.ts';

const root = 'studio/output/opening/quay-gate';

describe('which job made a version', () => {
  it.each([
    [`${root}/stone/a.png`, 'stone'],
    [`${root}/stone/frames/0001.png`, 'stone'],
    ['studio/areas/opening/quay-gate/place/b.png', 'place'],
    [`${root}/a.png`, 'other'],
  ])('%s', (path, job) => expect(jobOf(path, 'quay-gate')).toBe(job));
  it('reads as a name', () => expect(binName('limewash-pier')).toBe('Limewash pier'));
});

describe('what a file is called', () => {
  const index = {
    shotWithFile: () => ({ id: 'quay-gate', name: 'The quay gate' }), sceneOf: () => ({ name: 'The opening' }),
  } as unknown as Index;
  it('a film never ends in the folder it lies in', () =>
    expect(titleOf(`${root}/stone/doors.mp4`, index)).toBe('The opening · The quay gate'));
  it('a picture keeps its job', () => expect(titleOf(`${root}/stone/a.png`, index)).toBe('The opening · The quay gate · Stone'));
  it('a loose try is called by its file and not by its folder', () => expect(titleOf(`${root}/try/burst-2.png`, index)).toMatch(/Burst 2$/));
});
