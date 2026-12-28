import { describe, expect, it } from 'vitest';
import type { Media, Shot } from '../shared/types.ts';
import { binName, file, inOrder, jobOf } from '../src/shot/takes.ts';
import { titleOf } from '../src/ui/title.ts';
import type { Index } from '../src/film-index.ts';

const take = (path: string, mtime: number, more: Partial<Media> = {}): Media =>
  ({ path, mtime, size: 1, kind: path.endsWith('.wav') ? 'audio' : 'image', ...more });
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

describe('the versions, filed', () => {
  const shown = take(`${root}/stone/shown.png`, 1, { shownAt: 50 });
  const later = take(`${root}/place/later.png`, 2, { shownAt: 60 });
  const picked = take(`${root}/place/picked.png`, 3);
  const sound = take(`${root}/sound/edge.wav`, 9);
  const stone = take(`${root}/stone/new.png`, 8);
  const filed = file([shown, later, picked, sound, stone], 'quay-gate', picked.path);

  it('what the patron has had before them comes first, newest showing on top', () => expect(filed.yours).toEqual([later, shown, picked]));
  it('one bin for each job, newest first, each with all of its versions', () => {
    expect(filed.bins.map((b) => [b.job, b.media.length, b.newest])).toEqual([['sound', 1, 9], ['stone', 2, 8], ['place', 2, 3]]);
  });
  it('the face of a bin is its newest picture, and sounds have none', () => {
    expect(filed.bins.map((b) => b.face)).toEqual([undefined, stone, picked]);
  });
  it('the arrows walk each version once', () => expect(inOrder(filed)).toEqual([later, shown, picked, sound, stone]));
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
