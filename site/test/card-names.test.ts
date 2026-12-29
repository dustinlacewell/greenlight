/** The names on the cards of a phone: the pure parts. */
import { describe, expect, it } from 'vitest';
import type { Scene, Shot } from '../shared/types.ts';
import { choiceTitle, optionName } from '../src/deck/naming.ts';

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
    expect(optionName('')).toBe('');
  });
  it('a choice of the scene\'s only timed shot is called by the scene', () => {
    const s = scene(180, shot('door', 75), shot('sandbank', 0));
    expect(choiceTitle('door', s)).toBe('The opening');
    expect(choiceTitle('sandbank', s)).toBe('The sandbank');
  });
  it('among two timed shots, each by its own name', () => expect(choiceTitle('a', scene(180, shot('a', 75), shot('b', 30)))).toBe('The a'));
});
