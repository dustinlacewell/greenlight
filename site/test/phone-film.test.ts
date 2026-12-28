/** The phone's film page and the names on its cards: the pure parts. */
import { describe, expect, it } from 'vitest';
import type { Scene, Shot } from '../shared/types.ts';
import { begun, scrollFor, starts, timeAt, type Row } from '../src/film/phone/scale.ts';
import { restAt } from '../src/shot/phone/rest-at.ts';
import { choiceTitle, optionName, optionWords } from '../src/deck/naming.ts';
import { reasons, reasonWords } from '../src/deck/why.ts';

const shot = (id: string, seconds: number, state: Shot['state'] = 'test', pictured = true): Shot => ({
  id, name: `The ${id}`, seconds, state, line: '', media: [], pages: [],
  best: pictured ? { path: `${id}.png`, kind: 'image', mtime: 1, size: 1 } : undefined,
});
const scene = (seconds: number, ...shots: Shot[]): Scene => ({ id: 's', name: 'The opening', seconds, domain: '', knows: '', shots, shelf: [] });

describe('what has a picture', () => {
  it('is begun with a shot that has a picture, never with an idea, a plan or a dropped one', () => {
    expect(begun(scene(180, shot('a', 75)))).toBe(true);
    expect(begun(scene(180, shot('b', 30, 'concept'), shot('c', 30, 'planned'), shot('d', 30, 'dropped'), shot('e', 30, 'test', false)))).toBe(false);
  });
});

describe('the bar and the list', () => {
  // a tall picture, then two thin bands
  const rows: Row[] = [{ top: 0, height: 160, start: 0, seconds: 180 }, { top: 162, height: 48, start: 180, seconds: 240 }, { top: 212, height: 48, start: 420, seconds: 120 }];
  it('knows the second at a height', () => {
    expect(timeAt(rows, 0)).toBe(0);
    expect(timeAt(rows, 80)).toBe(90);
    expect(timeAt(rows, 161)).toBe(180);
    expect(timeAt(rows, 999)).toBe(540);
  });
  it('scrolls so that the finger\'s second is in the middle', () => {
    const at = scrollFor(rows, 100, 160, 180);
    expect((timeAt(rows, at) + timeAt(rows, at + 100)) / 2).toBeCloseTo(180, 0);
  });
  it('stops at the two ends', () => {
    expect(scrollFor(rows, 100, 160, 0)).toBeCloseTo(0, 3);
    expect(scrollFor(rows, 100, 160, 540)).toBeCloseTo(160, 3);
  });
  it('places each scene after the ones before', () => expect(starts([scene(180), scene(240)]).map((r) => r.start)).toEqual([0, 180]));
});

describe('names', () => {
  it('an option is called by the first words of its note', () => {
    expect(optionName('Low. The boat lies on its side.')).toBe('Low');
    expect(optionName('Over the edge. Rock like land, 1.5 km.')).toBe('Over the edge');
    expect(optionName('The crack: a dark gap')).toBe('The crack');
    expect(optionName('one door')).toBe('One door');
    expect(['Low. Bands of doors. No sound.', 'The crack: a dark gap', 'one door'].map(optionWords)).toEqual(['Bands of doors. No sound.', 'A dark gap', '']);
    expect(optionName('')).toBe('');
  });
  it('a choice of the scene\'s only timed shot is called by the scene', () => {
    const s = scene(180, shot('door', 75), shot('sandbank', 0));
    expect(choiceTitle('door', s)).toBe('The opening');
    expect(choiceTitle('sandbank', s)).toBe('The sandbank');
  });
  it('among two timed shots, each by its own name', () => expect(choiceTitle('a', scene(180, shot('a', 75), shot('b', 30)))).toBe('The a'));
});

describe('ready reasons', () => {
  it('offer sound only for a film that has it', () => {
    expect(reasons({ kind: 'film', good: false, sounding: false })).toEqual(['The picture', 'The movement', 'Too slow']);
    expect(reasons({ kind: 'film', good: true, sounding: true })).toEqual(['The picture', 'The movement', 'The sound', 'More of this']);
  });
  it('never speak of movement for a still', () => expect(reasons({ kind: 'picture', good: false })).toEqual(['The light', 'The shapes']));
  it('go into the note as plain words, with what was typed after', () => {
    expect(reasonWords('Too slow', '')).toBe('Too slow.');
    expect(reasonWords('The sound', ' the low note ')).toBe('The sound. the low note');
  });
});

describe('where a talk rests on a phone', () => {
  it('at its foot, with a whole bubble at the top', () => {
    expect(restAt([10, 300, 520], 700, 400)).toEqual({ scroll: 512, empty: 212 });
    expect(restAt([10, 308, 520], 700, 400)).toEqual({ scroll: 300, empty: 0 });
  });
  it('a short talk stands at the top, and a newest longer than the screen at its beginning', () => {
    expect(restAt([10], 200, 400)).toEqual({ scroll: 0, empty: 0 });
    expect(restAt([10, 200], 1000, 400)).toEqual({ scroll: 192, empty: 0 });
  });
});
