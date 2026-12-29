/** The director's plain words, the film so far, older choices without their head, and black stills. */
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import type { Entry, Grade, Media, Scene, Shot, State } from '../shared/types.ts';
import { isBlack, pictures } from '../server/media/pictures.ts';
import { moments } from '../server/media/small.ts';
import { assemble } from '../server/model/assemble.ts';
import { readNow } from '../server/read/now.ts';
import { bare, foldCards } from '../shared/fold.ts';
import { filmsOf } from '../shared/length.ts';
import { reelOf } from '../src/film/reel.ts';
import { NO_FILM } from '../src/no-film.ts';
import { indexOf } from '../src/film-index.ts';
import { comingNext, whenDue } from '../src/desk/judge/coming-next.ts';
import { fixture } from './fixture.ts';

const at = (h: number, m: number, day = 26) => new Date(2026, 11, day, h, m).getTime();
const PAGE = `---
what: now
---
# Now
- until 22:15 | law-of-the-dune | The sandbank with one long ridge.
- until 00:30 | market | The stroll, begun anew.

# Next
- next | harbour | The **harbour**.
`;

describe('now.md', () => {
  it('gives each line its id, its sentence and its hour, past midnight too', () => {
    const got = readNow(PAGE, at(21, 55));
    expect(got.making).toEqual([
      { id: 'law-of-the-dune', words: 'The sandbank with one long ridge.', until: at(22, 15) },
      { id: 'market', words: 'The stroll, begun anew.', until: at(0, 30, 27) },
    ]);
    expect(got.next).toEqual([{ id: 'harbour', words: 'The harbour.' }]);
    expect(got.bad).toEqual([]);
  });
  it('keeps an hour gone by on the day it was written', () => expect(readNow(PAGE, at(23, 0)).making![0].until).toBe(at(22, 15)));
  it('leaves out a part with a broken line, and keeps the other', () => {
    const got = readNow(PAGE.replace('- until 00:30 |', '- until soon |'), at(21, 55));
    expect(got.making).toBeUndefined();
    expect(got.next).toHaveLength(1);
    expect(got.bad).toHaveLength(1);
  });
  it('says nothing for a missing page, an empty part or rubbish', () => {
    for (const text of ['', '# Now\n\n# Next\n', '\u0000\u0001 | | |']) expect(readNow(text, 0)).toMatchObject({ making: undefined, next: undefined });
  });

  const film = fixture();
  afterAll(film.remove);
  it('reaches the page from the director\'s folder, and its absence is no error', () => {
    expect(assemble(film.root).now).toEqual({});
    film.put('studio/departments/production/open/now.md', PAGE);
    expect(assemble(film.root).now!.next![0].id).toBe('harbour');
    film.put('studio/departments/production/open/now.md', '# Now\n- broken\n');
    expect(assemble(film.root).unread.join()).not.toContain('now.md');
  });
});

describe('when the work is due', () => {
  const due = at(22, 0);
  it('is told as an hour until it has come', () => expect(whenDue(due, due - 1)).toEqual({ when: 'until 10:00\u00a0PM', late: false }));
  it('is never told as to come once it has gone', () => {
    expect(whenDue(due, due + 60_000).when).toBe('due now');
    expect(whenDue(due, due + 31 * 60_000).when).toBe('running late');
  });
});

const video = (path: string, shownAt?: number, grade?: Grade): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt, grade });
const shot = (id: string, media: Media[], more: Partial<Shot> = {}): Shot => ({ id, name: `The ${id}`, seconds: 30, state: 'test', line: '', media, pages: [], ...more });
const scene = (id: string, ...shots: Shot[]): Scene => ({ id, name: 'Market', seconds: 180, domain: id, knows: '', shots, shelf: [] });

describe('the names on the director\'s lines', () => {
  const index = indexOf({ sections: [{ id: 'a', name: 'A', scenes: [scene('market', shot('crossing', []))] }], entries: [] } as unknown as State);
  it('are the ones they know, and none where there is no name: an id is never shown', () => {
    const names = ['market', 'crossing', 'some-maker-id'].map((id) => comingNext({ id, words: id }, 0, index).name);
    expect(names).toEqual(['Market', 'The crossing', undefined]);
  });
});

describe('the film so far', () => {
  it('takes loved, then liked, then the newest not refused', () => {
    const media = [video('new.mp4', 40), video('no.mp4', 50, 'refused'), video('liked.mp4', 10, 'liked'), video('loved.mp4', undefined, 'loved')];
    expect(filmsOf(shot('a', media)).map((m) => m.path)).toEqual(['loved.mp4', 'liked.mp4', 'new.mp4']);
  });
  it('never plays a maker\'s trial or a still', () => {
    const still: Media = { ...video('a.png', 5, 'loved'), kind: 'image' };
    expect(filmsOf(shot('a', [video('try.mp4'), still]))).toEqual([]);
  });
  it('runs in the film\'s order and passes over a dropped shot and one with no film', () => {
    const scenes = [
      scene('one', shot('late', [video('2.mp4', 1)], { at: 100 }), shot('none', []), shot('gone', [video('x.mp4', 1)], { state: 'dropped' })),
      scene('two', shot('last', [video('3.mp4', 1)])),
    ];
    scenes[0].shots.unshift(shot('early', [video('1.mp4', 1)], { at: 0 }));
    expect(reelOf(NO_FILM, scenes).clips.map((c) => c.shot.id)).toEqual(['early', 'late', 'last']);
  });
});

describe('an older choice in the talk', () => {
  const entry = (body: string): Entry => ({ id: 'e', kind: 'patron', who: '', ts: 1, when: '2026-12-26', body, links: [] });
  it('loses its head and keeps their words', () => {
    expect(foldCards([entry('Picked options 1 and 3 of 3: 1 and 3 are best')])[0].body).toBe('1 and 3 are best');
    expect(bare('None of the 3: too dark')).toBe('too dark');
  });
  it('still says what they did where they said no word', () => {
    expect(bare('Picked option 2 of 3')).toBe('Picked 2.');
    expect(bare('None of the 3')).toBe('None of them.');
  });
  it('leaves other words as they are', () => expect(bare('None of the light reaches it')).toBe('None of the light reaches it'));
});

describe('a black still', () => {
  const grey = (lit: number) => Uint8Array.from({ length: 1000 }, (_, i) => (i < lit ? 200 : 8));
  it('is told from a night picture with a few lights', () => expect([isBlack(grey(0)), isBlack(grey(20))]).toEqual([true, false]));
  it('is looked for past, at other moments', () => expect(moments(30).slice(0, 2)).toEqual(['10.00', '16.50']));

  const film = fixture();
  afterAll(film.remove);
  it('is taken from where the film is lit', async () => {
    const path = join(film.root, 'dark-first.mp4');
    // black for two seconds, then white for one: the third of it is black
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=64x36:d=2', '-f', 'lavfi', '-i', 'color=white:s=64x36:d=1',
      '-filter_complex', 'concat=n=2', '-threads', '1', '-pix_fmt', 'yuv420p', path]);
    const still = await pictures(film.root).small(path, { width: 160 });
    expect(statSync(still!).size).toBeGreaterThan(0);
    const grey = execFileSync('ffmpeg', ['-v', 'error', '-i', still!, '-vf', 'format=gray', '-f', 'rawvideo', 'pipe:1']);
    expect(isBlack(grey)).toBe(false);
  }, 30_000);
});
