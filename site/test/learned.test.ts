import { afterAll, describe, expect, it } from 'vitest';
import { departmentsOf } from '../server/model/history/departments.ts';
import { learnedOn, readBegun, shotOf, type Back } from '../server/model/history/learned.ts';
import { placesOf } from '../server/model/history/places.ts';
import type { HistoryFacts } from '../server/model/history/rows.ts';
import { learnedAbout } from '../server/read/history-learned.ts';
import { readLookBack } from '../server/read/lookback.ts';
import { readChanges } from '../server/read/lookback-changes.ts';
import { fixture } from './fixture.ts';

const page = (head: string, body: string) => `---\n${head}\n---\n${body}`;
const places = placesOf([], [], (p) => /^studio\/areas\/(harbour\/pier|opening\/land)$/.test(p));
const depts = departmentsOf(['light-and-air', 'science', 'sound']);
const back = (name: string, ts: number, text: string, over: Partial<Back> = {}): Back => ({ path: `${name}.md`, ts, back: readLookBack(text), changed: [], ...over });

describe('what a look-back says was changed', () => {
  it('is the page, and what it does in the words of the look-back', () => {
    expect(readChanges('- [ ] wasted: two hours. Changed: `science/checks/seen_when.py` prints the second and the size. Its first run found a white disc.'))
      .toEqual([{ named: 'science/checks/seen_when.py', does: 'Prints the second and the size' }]);
    expect(readChanges('- [x] a rise is cut -> changed: `departments/sound/ear.md`, last part: on the way home nothing shines.'))
      .toEqual([{ named: 'departments/sound/ear.md', does: 'On the way home nothing shines' }]);
    expect(readChanges('changed: studio/departments/motion/solver.md, "Where fog meets stone".')).toEqual([{ named: 'studio/departments/motion/solver.md', does: 'Where fog meets stone' }]);
  });
  it('may be two pages at once, the same page again, or a page with no word on it', () => {
    expect(readChanges('- changed: science/learned.md and journal.md: the crude thing goes first.\n- changed: the same page, "Bands are waves".\n- changed: `finds.md`.'))
      .toEqual([{ named: 'science/learned.md', does: 'The crude thing goes first' }, { named: 'journal.md', does: 'The crude thing goes first' },
        { named: 'journal.md', does: 'Bands are waves' }, { named: 'finds.md' }]);
  });
  it('is no wish, no word without a page, and no sentence about another page', () => {
    expect(readChanges('Change: `briefing.md`: judge small.\n\nchanged: nothing yet.')).toEqual([]);
    expect(readChanges('Changed: `a/rooms.md`. Our slowing replaces it: `a/silence.md`.')).toEqual([{ named: 'a/rooms.md' }]);
    expect(readChanges('changed: `a/head.py`: first the person, then `moves`')).toEqual([{ named: 'a/head.py', does: 'First the person, then moves' }]);
  });
  it('ends with one sentence for the patron, where there is one', () => {
    expect(readLookBack('- [ ] worked: we learned a lot\n\nWe learned that the sun is\nworth nothing, so from now on we ask first.\n').learned).toBe('We learned that the sun is worth nothing, so from now on we ask first.');
    expect(readLookBack('- [ ] worked: all').learned).toBeUndefined();
  });
});

describe('the shot of a look-back', () => {
  const of = (text: string, begun?: string, works?: string[]) => shotOf(places, { back: readLookBack(text), works, ...(begun ? { begun: { place: begun, depts: [] } } : {}) });
  it('is where the job was begun, else the shot it names most, else what its talk worked on', () => {
    expect(of('in areas/opening/land/x.py', 'harbour/pier/second')).toBe('harbour/pier');
    expect(of('`areas/harbour/pier/a.py`, `areas/opening/land/x.py`, studio/areas/opening/land', undefined)).toBe('opening/land');
    expect(of('nothing', undefined, ['stock/tool/x', 'areas/harbour/pier/second'])).toBe('harbour/pier');
  });
  it('lies in the scene it was begun in, and is none where only the scene is known', () => {
    expect(of('as in areas/opening/land, but areas/harbour/pier', 'harbour')).toBe('harbour/pier');
    expect(of('as in areas/opening/land', 'harbour')).toBeUndefined();
    expect(of('in areas/harbour/pier', '-')).toBeUndefined();
  });
  it('is read from the lines of begun.md', () => {
    expect(readBegun('# Begun\n\n- 12-28 03:45 | sun | harbour | science\n- 12-28 04:45 | sun | harbour/pier | science light-and-air\nbroken').get('sun')).toEqual({ place: 'harbour/pier', depts: ['science', 'light-and-air'] });
  });
});

describe('what the departments of a shot learned', () => {
  const at = 'areas/harbour/pier';
  const changed = [{ path: 'studio/a.md', name: 'A' }];
  it('stands by department, the newest first, and leaves out what has nothing to tell', () => {
    const got = learnedOn('harbour/pier', [
      back('old', 1, page('what: look back of science\ndepartment: science', at), { changed }),
      back('empty', 9, page('what: x\ndepartment: sound', at), {}),
      back('land', 8, page('what: x\ndepartment: sound', 'areas/opening/land'), { changed }),
      back('light', 2, page('what: x\ndepartment: light and air, for production', `${at}\n\nWe learned A, so from now on B.`)),
      back('sun', 3, page('what: x\nfrom: science, 28 December 2026', `${at}\n\nWe learned C, so from now on D.`)),
      back('sky', 4, page('what: the sky\nfrom: weather, 28 December 2026', at), { changed }),
    ], places, depts);
    expect(got.map((g) => [g.who, g.dept, g.backs.map((b) => b.said)])).toEqual([
      ['Weather', undefined, ['The sky']],
      ['Science', 'science', ['We learned C, so from now on D.', 'Look back of science']],
      ['Light and air', 'light-and-air', ['We learned A, so from now on B.']],
    ]);
  });

  const film = fixture();
  afterAll(film.remove);
  it('shows only pages that are there, each once, and what of them can be opened', () => {
    film.put('studio/departments/science/handbook/lamps2.md', '# How lamps2 burn\n');
    film.put('studio/departments/science/checks/seen.py', '');
    film.put('studio/stock/tool/lines/card.md', '# Free lines\n');
    film.put('studio/departments/production/open/look-backs/sun.md', page('what: lamps2\ndepartment: science',
      `${at}\n- changed: \`science/handbook/lamps2.md\`: one lamp.\n- changed: handbook/lamps2.md, "Two lamps".\n- changed: \`science/checks/seen.py\` prints.\n- changed: \`stock/tool/lines\`, a second.\n- changed: \`gone/away.md\`.\n- changed: ../../secret.md\n`));
    const facts = { places, depts, talks: [] } as unknown as HistoryFacts;
    expect(learnedAbout(film.root, facts, 'harbour/pier')[0].backs[0].changed).toEqual([
      { path: 'studio/departments/science/handbook/lamps2.md', name: 'How lamps2 burn', does: 'One lamp. Two lamps', page: 'studio/departments/science/handbook/lamps2.md' },
      { path: 'studio/departments/science/checks/seen.py', name: 'Seen', does: 'Prints' },
      { path: 'studio/stock/tool/lines', name: 'Free lines', does: 'A second', page: 'studio/stock/tool/lines/card.md' },
    ]);
  });
});
