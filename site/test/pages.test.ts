/** The pages a crew writes, in the shapes of docs/formats: the way through, first sight, talks of a room, and the board as efforts. */
import { describe, expect, it } from 'vitest';
import { effortsOf } from '../server/model/board-efforts.ts';
import { readFirstSight } from '../server/read/first-sight.ts';
import { voices } from '../../core/formats/talk.ts';
import { areaOrder, readWay } from '../../core/formats/way.ts';
import type { BoardRow } from '../shared/types.ts';

describe('the order of the film', () => {
  it('the areas, each with its sentence', () =>
    expect(areaOrder('---\nwhat: x\n---\n# Low tide\n\n1. harbour: a harbour runs dry\n2. `market`: the stalls\nno area\n')).toEqual([{ area: 'harbour', sentence: 'a harbour runs dry' }, { area: 'market', sentence: 'the stalls' }]));
  it('the pieces, by the heads of the table; a row out of shape is told, and a state nobody knows is only planned', () => {
    const way = readWay('# Harbour\n\n| seconds | piece | state | name | what happens |\n|---|---|---|---|---|\n| 20 | quay | loved | The quay | Fog. |\n| x | all-boats | someday | All | Boats. |\n| 3 | ../x | loved | No | no |\n\n| other | table |\n|---|---|\n| a | b |\n', 'way.md');
    expect(way.title).toBe('Harbour');
    expect(way.items).toEqual([{ piece: 'quay', name: 'The quay', seconds: 20, state: 'loved', happens: 'Fog.' }, { piece: 'all-boats', name: 'All', seconds: 0, state: 'planned', happens: 'Boats.', written: 'someday' }]);
    expect(way.bad).toHaveLength(1);
  });
});

describe('first sight', () => {
  const page = '---\nwhat: x\n---\n# First sight: tilt\n\n- meant: A boat lies down.\n- film: `studio/output/a/b/tilt.mp4` 0123456789ab\n- verdict: partly\n- nobody saw: the rope\n\n## Stranger 1\n1. A boat falls.\n2. Evening.\n\n## The reader who compared\nBoth saw it.\n';
  it('is what was meant beside what each stranger saw', () => {
    expect(readFirstSight(page)).toEqual({ meant: 'A boat lies down.', verdict: 'partly', missed: 'the rope', mark: '0123456789ab', compared: ['Both saw it.'],
      strangers: [{ name: 'Stranger 1', lines: ['A boat falls.', 'Evening.'] }] });
  });
  it('an empty page is none', () => expect(readFirstSight('# First sight\n')).toBeUndefined());
});

it('a talk of a room is cut at its voices', () => {
  expect(voices('---\nwhat: x\n---\n# Quay\n\n**11:02 light:** The lamp first.\nThen the fog.\n\n**11:04 the director:** Yes.\n')).toEqual([
    { who: 'light', time: '11:02', body: 'The lamp first.\nThen the fog.' }, { who: 'the director', time: '11:04', body: 'Yes.' }]);
});

it('a long name in bold is a voice of its own', () => {
  expect(voices('**Light, 1:36 AM.** It stands.\n\n**The sound maker to the light maker, 1:40 AM.** Thank you.').map((v) => [v.who, v.body])).toEqual([
    ['Light', 'It stands.'], ['The sound maker to the light maker', 'Thank you.']]);
});

describe('the board, as what is worked on', () => {
  const row = (scene: string, who: string, due = '', closed = false): BoardRow => ({ scene, stage: 'make', who, began: 0, limit: 30, due, closed });
  const facts = { rows: [], next: [], waiting: [], shots: [{ id: 'harbour/quay', name: 'The quay' }], areas: [{ id: 'market', name: 'The market' }], departments: ['light'] };
  it('one effort for each place, what is made before what waits before what comes', () => {
    const got = effortsOf({ ...facts, rows: [row('harbour/quay', 'fog: a thicker one', 'one still'), row('harbour/quay', 'fog: again'), row('market', 'x', '', true)], waiting: ['harbour/quay', 'market'], next: [{ id: 'harbour/all-boats', words: 'then these' }] });
    expect(got.map((e) => [e.id, e.name, e.state, e.now])).toEqual([['harbour-quay', 'The quay', 'working', 'One still'], ['market', 'The market', 'you', ''], ['harbour-all-boats', 'All boats', 'next', 'then these']]);
    expect(got[0].where).toEqual(['areas/harbour/quay']);
  });
  it('a job of no place is told by its own words', () => expect(effortsOf({ ...facts, rows: [row('-', 'tidy: the shelves')] })[0]).toMatchObject({ name: 'The shelves', where: [] }));
});
