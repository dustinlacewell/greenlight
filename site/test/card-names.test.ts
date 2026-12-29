/** The names on the cards of a phone, and the reasons it offers: the pure parts. */
import { describe, expect, it } from 'vitest';
import type { Scene, Shot } from '../shared/types.ts';
import { choiceTitle, optionName, optionWords } from '../src/deck/naming.ts';
import { reasons, reasonWords } from '../src/deck/why.ts';

const shot = (id: string, seconds: number, state: Shot['state'] = 'test', pictured = true): Shot => ({
  id, name: `The ${id}`, seconds, state, line: '', media: [], pages: [],
  best: pictured ? { path: `${id}.png`, kind: 'image', mtime: 1, size: 1 } : undefined,
});
const scene = (seconds: number, ...shots: Shot[]): Scene => ({ id: 's', name: 'The opening', seconds, domain: '', knows: '', shots, shelf: [] });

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
