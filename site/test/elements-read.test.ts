/** Elements and what is made with them, as timeline.json is read: leniently, and never with a ring. */
import { describe, expect, it } from 'vitest';
import { readTimeline } from '../../core/formats/timeline.ts';

const film = (elements: object[], uses: string[] = []) => readTimeline(JSON.stringify({
  sections: [{ id: 'day', scenes: [{ id: 'harbour', shots: [{ id: 'first-boat', uses }] }] }], elements,
}));
const element = (id: string, more: object = {}) => ({ id, name: id, line: 'What it is.', where: [], ...more });

describe('the elements of the list of shots', () => {
  it('are read with their earlier names and what they are made with', () =>
    expect(film([element('harbour-fog', { was: ['The grey'], uses: ['water'], pick: 'a.mp4' }), element('water')], ['harbour-fog']).elements).toEqual([
      { id: 'harbour-fog', name: 'harbour-fog', was: ['The grey'], line: 'What it is.', where: [], uses: ['water'], pick: 'a.mp4' },
      { id: 'water', name: 'water', line: 'What it is.', where: [] },
    ]));

  it('pass over an id that is not there, and one that uses itself', () => {
    const read = film([element('water', { uses: ['water', 'nothing', 'fog', 'fog'] }), element('fog')], ['nothing', 'fog', 'first-boat', 'fog']);
    expect(read.elements[0].uses).toEqual(['fog']);
    expect(read.sections[0].scenes[0].shots[0].uses).toEqual(['fog']);
    expect(read.bad).toEqual([]);
  });

  it('pass over the link that would close a ring, and keep the ones before it', () => {
    const read = film([element('a', { uses: ['b'] }), element('b', { uses: ['c'] }), element('c', { uses: ['a'] })]);
    expect(read.elements.map((e) => e.uses)).toEqual([['b'], ['c'], undefined]);
  });

  it('pass over one without an id or with an id that is taken, and say so', () => {
    const read = film([element('first-boat'), element('harbour'), element(''), element('fog'), element('fog', { name: 'Other' })]);
    expect(read.elements.map((e) => e.name)).toEqual(['fog']);
    expect(read.bad).toHaveLength(4);
  });
});
