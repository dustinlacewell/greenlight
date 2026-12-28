import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { byteRange } from '../server/http/range.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const state = assemble(f.root, new Date(2026, 11, 26, 18, 0));
const scene = state.sections[0].scenes[0];
const shot = scene.shots[0];

describe('every file of the design\'s table is read', () => {
  it('timeline: sections, scenes, shots, lengths, states', () => {
    expect([state.title, state.seconds, scene.name, shot.name, shot.seconds, shot.state]).toEqual(
      ['The Test Film', 180, 'The opening', 'The quay gate', 75, 'test']);
  });
  it('the way through, pages and media of a shot', () => {
    expect(scene.brief?.title).toBe('The opening: the way through');
    expect(shot.pages.map((p) => p.title)).toEqual(['The quay gate']);
    expect(shot.media.map((m) => m.kind).sort()).toEqual(['image', 'video']);
  });
  it('shown, verdicts, gates, board, talk, look backs, notes', () => {
    const png = shot.media.find((m) => m.kind === 'image')!;
    expect([!!png.shownAt, png.grade]).toEqual([true, 'liked']);
    expect(state.board.map((r) => r.who)).toEqual(['place maker']);
    expect([state.inHand, state.dailies]).toEqual(['the opening', '19:30']);
    const said = state.entries.map((e) => e.body);
    expect(said.some((b) => b.includes('left wall'))).toBe(true);
    expect(said.some((b) => b.includes('missing: a measure'))).toBe(true);
    const note = state.entries.find((e) => e.note)!;
    expect([note.body, note.note?.second, note.note?.x, note.note?.file, note.note?.answer]).toEqual(['darker', 2.5, 0.5, 'a.mp4', 'done: darker']);
  });
  it('waits: a film shown without a verdict, a concept without a green light', () => {
    expect(state.waiting.map((w) => [w.type, w.thing])).toEqual([['showing', 'quay-gate'], ['concept', 'second-door']]);
  });
});

describe('a broken line does not break it', () => {
  it('marks what it passed over', () => {
    for (const name of ['sent.md', 'opening.md', 'notes.md', 'gates.md', 'board.md', 'timeline.json'])
      expect(state.unread.join('\n')).toContain(name);
  });
  it('a broken timeline gives an empty film', () => {
    const g = fixture();
    g.put('studio/vision/timeline.json', '{');
    expect(assemble(g.root).sections).toEqual([]);
    g.remove();
  });
});

describe('byte ranges', () => {
  it.each([
    [undefined, 'whole'], ['bytes=2-5', { start: 2, end: 5 }], ['bytes=7-', { start: 7, end: 9 }], ['bytes=-3', { start: 7, end: 9 }],
    ['bytes=4-99', { start: 4, end: 9 }], ['bytes=10-', 'none'], ['nonsense', 'whole'],
  ])('%s', (header, expected) => expect(byteRange(header, 10)).toEqual(expected));
});
