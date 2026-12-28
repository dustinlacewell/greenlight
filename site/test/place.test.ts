import { describe, expect, it } from 'vitest';
import { holes, place, roomOf, starts } from '../shared/place.ts';
import { applyOp } from '../server/write/ops.ts';

const shots = [{ id: 'a', seconds: 40 }, { id: 'b', seconds: 30 }];
const at = (spots: { id: string; at: number }[] | undefined) => spots?.map((s) => `${s.id}@${s.at}`).join(' ');

describe('a shot in the free time of its scene', () => {
  it('stands after the one before it until it is put somewhere', () => {
    expect(starts(shots).map((p) => p.start)).toEqual([0, 40]);
    expect(holes(180, shots)).toEqual([{ start: 70, seconds: 110 }]);
  });
  it('goes where it is pulled, and the other stays', () => expect(at(place(180, shots, 'b', 101))).toBe('a@0 b@100'));
  it('stops at its neighbour and at the end of the scene', () => {
    expect(at(place(180, shots, 'b', 10))).toBe('a@0 b@40');
    expect(at(place(180, shots, 'b', 400))).toBe('a@0 b@150');
  });
  it('may jump over a neighbour into a hole that holds it', () => expect(at(place(180, shots, 'a', 110))).toBe('b@40 a@110'));
  it('stays put in a full scene', () => expect(at(place(70, shots, 'b', 0))).toBe('a@0 b@40'));
  it('is nowhere when nothing holds it', () => expect(place(50, shots, 'b', 0)).toBeUndefined());
  it('makes the scene longer only when the shots do not fit', () => expect(roomOf(50, shots)).toBe(70));
});

describe('the change in timeline.json', () => {
  const film = () => ({ sections: [{ id: 's', scenes: [{ id: 'c', seconds: 180, shots: [
    { id: 'a', seconds: 40 }, { id: 'gone', seconds: 10, state: 'dropped' }, { id: 'b', seconds: 30 }] }] }] });
  it('place, and its way back, leave the file as it was', () => {
    const j = film();
    const { inverse } = applyOp(j, { op: 'place', id: 'a', at: 100 });
    expect(j.sections[0].scenes[0].shots.map((s: any) => [s.id, s.at])).toEqual([['b', 40], ['gone', undefined], ['a', 100]]);
    applyOp(j, inverse);
    expect(j).toEqual(film());
  });
  it('Earlier after a place still puts it first', () => {
    const j = film();
    applyOp(j, { op: 'place', id: 'b', at: 100 });
    const { inverse } = applyOp(j, { op: 'move', id: 'b', scene: 'c', index: 0 });
    expect(starts(j.sections[0].scenes[0].shots.filter((s) => s.id !== 'gone')).map((p) => [p.shot.id, p.start])).toEqual([['b', 0], ['a', 30]]);
    applyOp(j, inverse);
    expect((j.sections[0].scenes[0].shots.find((s: any) => s.id === 'b') as any).at).toBe(100);
  });
});

describe('to another scene', () => {
  const two = () => ({
    sections: [{ scenes: [
      { id: 'c', seconds: 180, shots: [{ id: 'a', seconds: 30 }, { id: 'b', seconds: 40, at: 90 }] },
      { id: 'd', seconds: 60, shots: [] as any[] },
    ] }],
  });
  it('remembers where it came from, and the undo puts all back', () => {
    const j = two();
    const { inverse } = applyOp(j, { op: 'move', id: 'b', scene: 'd', index: 999 });
    expect(j.sections[0].scenes[1].shots).toEqual([{ id: 'b', seconds: 40, moved: { from: 'c', place: 1, at: 90 } }]);
    applyOp(j, inverse);
    expect(j).toEqual(two());
  });
  it('forgets it when the shot is put back later', () => {
    const j = two();
    applyOp(j, { op: 'move', id: 'b', scene: 'd', index: 0 });
    applyOp(j, { op: 'move', id: 'b', scene: 'c', index: 1, at: 90 });
    expect(j).toEqual(two());
  });
});
