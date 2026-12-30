/** The changes to the elements of timeline.json: each with the change that undoes it. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { applyOp } from '../server/write/ops.ts';
import { changeTimeline } from '../server/write/timeline.ts';
import { DIR, pages } from '../shared/folders.ts';
import type { TimelineOp } from '../shared/types.ts';
import { fixture } from './fixture.ts';

const element = (id: string, name: string, more: object = {}) => ({ id, name, line: `${name}.`, where: [], ...more });
const film = () => ({
  sections: [{ id: 'day', scenes: [{ id: 'harbour', seconds: 60, shots: [
    { id: 'first-boat', name: 'The first boat', uses: ['fog', 'water'] },
    { id: 'the-crane', name: 'The crane', uses: ['fog'] },
  ] }] }],
  elements: [element('water', 'Water', { keep: 'what no program knows' }), element('fog', 'Harbour fog', { uses: ['water'] }), element('rain', 'Rain', { uses: ['fog'] })],
}) as Record<string, any>;
const text = (j: object) => JSON.stringify(j, null, 1);
/** The change is made, its undo is made, and the page is as it was, byte for byte. */
function undone(op: TimelineOp, j = film()): Record<string, any> {
  const before = text(j);
  const { inverse } = applyOp(j, op);
  const after = JSON.parse(text(j));
  applyOp(j, JSON.parse(JSON.stringify(inverse)));
  expect(text(j)).toBe(before);
  return after;
}

describe('a new element', () => {
  it('gets an id that nothing has, and its own two folders', () => {
    const j = film();
    expect(applyOp(j, { op: 'addElement', name: ' Water ', line: 'More of it.' })).toEqual({ id: 'water-b', inverse: { op: 'dropElement', id: 'water-b' } });
    expect(applyOp(j, { op: 'addElement', name: 'First boat', line: '' }).id).toBe('first-boat-b');
    expect(j.elements[3]).toEqual({ id: 'water-b', name: 'Water', line: 'More of it.', where: [`${DIR.output}/elements/water-b`, `${DIR.areas}/elements/water-b`] });
  });
  it('keeps a new shot from taking its id', () => expect(applyOp(film(), { op: 'add', scene: 'harbour', name: 'Rain', seconds: 1, line: '' }).id).toBe('rain-b'));
  it('needs a name', () => expect(() => applyOp(film(), { op: 'addElement', name: ' ', line: 'x' })).toThrow('needs a name'));
});

describe('another name', () => {
  it('puts the old one at the front, once, and never the new one', () => {
    const j = film();
    const names = () => [j.elements[1].name, j.elements[1].was];
    for (const name of ['Sea mist', 'Harbour fog', 'Sea mist', 'Sea mist']) applyOp(j, { op: 'setElement', id: 'fog', name });
    expect(names()).toEqual(['Sea mist', ['Harbour fog']]);
  });
  it('is undone with the earlier names as they were', () => {
    expect(undone({ op: 'setElement', id: 'fog', name: 'Sea mist', line: 'Mist.' }).elements[1]).toMatchObject({ name: 'Sea mist', line: 'Mist.', was: ['Harbour fog'] });
    const j = film();
    j.elements[1].was = ['The grey', 'Sea mist'];
    expect(undone({ op: 'setElement', id: 'fog', name: 'Sea mist' }, j).elements[1].was).toEqual(['Harbour fog', 'The grey']);
  });
});

describe('what a thing is made with', () => {
  it('is replaced, and put back', () => {
    expect(undone({ op: 'uses', id: 'the-crane', elements: ['rain', 'rain'] }).sections[0].scenes[0].shots[1].uses).toEqual(['rain']);
    expect(undone({ op: 'uses', id: 'rain', elements: ['water', 'fog'] }).elements[2].uses).toEqual(['water', 'fog']);
  });
  it('is refused where the id is not there, or the links would form a ring', () => {
    const no = (id: string, elements: string[], why: string) => expect(() => applyOp(film(), { op: 'uses', id, elements })).toThrow(why);
    no('the-crane', ['snow'], 'there is no element "snow"');
    no('the-crane', ['first-boat'], 'there is no element "first-boat"');
    no('harbour', ['fog'], 'there is no shot or element "harbour"');
    no('fog', ['fog'], '"Harbour fog" cannot use itself');
    no('water', ['rain'], '"Water" cannot use "Rain": "Rain" is already made with "Water", so the links would form a ring');
  });
});

describe('an element that is taken out', () => {
  it('leaves the list and every `uses`, and comes back byte for byte', () => {
    const after = undone({ op: 'dropElement', id: 'fog' });
    expect(after.elements.map((e: any) => [e.id, e.uses])).toEqual([['water', undefined], ['rain', []]]);
    expect(after.sections[0].scenes[0].shots.map((s: any) => s.uses)).toEqual([['water'], []]);
    undone({ op: 'dropElement', id: 'water' });
  });
  it('keeps a change that was made in between, when it comes back', () => {
    const j = film();
    const { inverse } = applyOp(j, { op: 'dropElement', id: 'fog' });
    applyOp(j, { op: 'uses', id: 'the-crane', elements: ['rain'] });
    applyOp(j, inverse);
    expect(j.sections[0].scenes[0].shots[1].uses).toEqual(['rain', 'fog']);
  });
  it('is not put back over another thing, or with a place outside of the production', () => {
    const back = (more: object) => () => applyOp(film(), { op: 'restoreElement', element: element('snow', 'Snow', more), index: 0, uses: [] });
    expect(back({ id: 'fog' })).toThrow('another thing');
    expect(back({ where: ['../elsewhere'] })).toThrow('not an element');
    expect(back({ where: ['C:/elsewhere'] })).toThrow('not an element');
  });
});

describe('the file', () => {
  const f = fixture();
  afterAll(f.remove);
  const written = () => JSON.parse(readFileSync(join(f.root, pages.timeline), 'utf8'));

  it('is written with the change, keeps the file the owner chose, and is left alone where the change is refused', async () => {
    f.put(pages.timeline, text(film()));
    await changeTimeline(f.root, { op: 'pick', id: 'fog', path: 'a.mp4' });
    expect(written().elements[1].pick).toBe('a.mp4');
    const before = readFileSync(join(f.root, pages.timeline), 'utf8');
    await expect(changeTimeline(f.root, { op: 'uses', id: 'water', elements: ['fog'] })).rejects.toThrow('ring');
    expect(readFileSync(join(f.root, pages.timeline), 'utf8')).toBe(before);
  });
});
