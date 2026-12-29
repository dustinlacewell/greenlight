/** The owner's order (docs/formats/cut.md): its moves and their undo. */
import { describe, expect, it } from 'vitest';
import { addSection, begin, chooseFilm, chooseTake, clipIn, firstCut, moveClip, moveSection, putClip, removeSection, renameSection, same, splitSection, step, takeOut, trimClip, undo, type Cut } from '../shared/cut.ts';

/** Each clip is called as its shot. */
const film = (sections: Record<string, string>): Cut =>
  ({ sections: Object.entries(sections).map(([id, clips]) => ({ id, name: id.toUpperCase(), clips: clips.split(' ').filter(Boolean).map((c) => ({ id: c, shot: c })) })), stands: { a: 'a1.mp4' } });
const told = (cut: Cut) => cut.sections.map((s) => `${s.id}: ${s.clips.map((c) => c.id).join(' ')}`.trim());
const two = film({ day: 'a b c', night: 'd' });

/** Each move with what it gives; the undo of each is tried below. */
const MOVES: [string, Cut, string[]][] = [
  ['a section last', addSection(two, 'The Storm'), ['day: a b c', 'night: d', 'the-storm:']],
  ['a section before another', addSection(two, 'Storm', 'night'), ['day: a b c', 'storm:', 'night: d']],
  ['a second section of one name', addSection(two, 'Day'), ['day: a b c', 'night: d', 'day-2:']],
  ['a section with a name in other letters', addSection(two, '夜'), ['day: a b c', 'night: d', 'section:']],
  ['a new section at a clip', splitSection(two, 'b', 'Dusk'), ['day: a', 'dusk: b c', 'night: d']],
  ['a section to the front', moveSection(two, 'night', 'day'), ['night: d', 'day: a b c']],
  ['a section to the end', moveSection(two, 'day'), ['night: d', 'day: a b c']],
  ['a section away', removeSection(two, 'day'), ['night: d']],
  ['a new clip last', putClip(two, { shot: 'x' }, 'day'), ['day: a b c x', 'night: d']],
  ['a new clip before another', putClip(two, { shot: 'x' }, 'day', 'b'), ['day: a x b c', 'night: d']],
  ['the same shot a second time', putClip(two, { shot: 'a' }, 'night'), ['day: a b c', 'night: d a-2']],
  ['a clip earlier in its section', moveClip(two, 'c', 'day', 'a'), ['day: c a b', 'night: d']],
  ['a clip later in its section', moveClip(two, 'a', 'day', 'c'), ['day: b a c', 'night: d']],
  ['a clip to the end of its section', moveClip(two, 'a', 'day'), ['day: b c a', 'night: d']],
  ['a clip to another section', moveClip(two, 'b', 'night', 'd'), ['day: a c', 'night: b d']],
  ['a clip out', takeOut(two, 'b'), ['day: a c', 'night: d']],
];

describe('the moves', () => {
  it.each(MOVES)('%s', (_, after, expected) => expect(told(after)).toEqual(expected));
  it.each(MOVES)('%s, and undone', (_, after) => expect(undo(step(begin(two), after)).now).toEqual(two));
  it('a new name', () => {
    expect(renameSection(two, 'day', '  The \n day ').sections[0]).toEqual({ ...two.sections[0], name: 'The day' });
    expect([renameSection(two, 'day', ' '), addSection(two, ' '), splitSection(two, 'b', ' ')]).toEqual([two, two, two]);
    expect(addSection(two, 'x'.repeat(200)).sections[2].name).toHaveLength(80);
  });
  it('the take that stands for a shot', () => {
    const chosen = chooseTake(two, 'b', 'b2.mp4');
    expect(chosen.stands).toEqual({ a: 'a1.mp4', b: 'b2.mp4' });
    expect(undo(step(begin(two), chosen)).now.stands).toEqual({ a: 'a1.mp4' });
  });
  it('a clip is trimmed, trimmed again, and whole again', () => {
    const at = (from?: number, to?: number, was = two) => trimClip(was, 'b', { from, to });
    expect(clipIn(at(1.23456, 4), 'b')).toEqual({ id: 'b', shot: 'b', from: 1.235, to: 4 });
    expect(clipIn(at(undefined, 3, at(1, 4)), 'b')).toEqual({ id: 'b', shot: 'b', to: 3 });
    expect(at(undefined, undefined, at(1, 4))).toEqual(two);
    expect([at(4, 4), at(5, 4), at(NaN), at(-3)]).toEqual([two, two, two, two]);
    expect(undo(step(begin(two), at(1, 4))).now).toEqual(two);
  });
  it('a clip gets a film of its own, and follows its shot again; its trim was of the old film', () => {
    const own = chooseFilm(trimClip(two, 'b', { from: 1 }), 'b', 'fog.mp4');
    expect(clipIn(own, 'b')).toEqual({ id: 'b', shot: 'b', file: 'fog.mp4' });
    expect(chooseFilm(trimClip(own, 'b', { to: 2 }), 'b', 'fog.mp4').sections[0].clips[1].to).toBe(2);
    expect(chooseFilm(own, 'b')).toEqual(two);
    expect(clipIn(putClip(two, { shot: 'a', file: 'try.mp4' }, 'day'), 'a-2')).toEqual({ id: 'a-2', shot: 'a', file: 'try.mp4' });
  });
  it('that name nothing there, or that is so already, change nothing', () => {
    const nothing = [putClip(two, { shot: 'x' }, 'none'), moveClip(two, 'a', 'none'), moveClip(two, 'x', 'day'), moveClip(two, 'a', 'day', 'a'), takeOut(two, 'x'), trimClip(two, 'x', { from: 1 }),
      chooseFilm(two, 'x', 'f'), splitSection(two, 'x', 'X'), splitSection(two, 'a', 'X'), moveSection(two, 'none'), moveSection(two, 'day', 'day'), removeSection(two, 'none'), renameSection(two, 'none', 'X')];
    expect(nothing.map((after) => same(after, two))).toEqual(nothing.map(() => true));
  });
  it('leave the order they are given as it was', () => expect(two).toEqual(film({ day: 'a b c', night: 'd' })));
});

describe('the steps', () => {
  it('go back one after the other, to the first and no further', () => {
    const h = step(step(begin(two), takeOut(two, 'a')), film({ day: '' }));
    expect(told(undo(h).now)).toEqual(['day: b c', 'night: d']);
    expect(undo(undo(undo(h)))).toEqual(begin(two));
  });
  it('a move that changed nothing is none', () => expect(step(begin(two), moveSection(two, 'night')).past).toEqual([]));
});

it('before the owner has begun there are the scenes of the list, all empty', () => {
  expect(firstCut([{ id: 'harbour', name: 'The harbour' }, { id: 'sea', name: 'The sea' }])).toEqual({
    sections: [{ id: 'harbour', name: 'The harbour', clips: [] }, { id: 'sea', name: 'The sea', clips: [] }], stands: {} });
});
