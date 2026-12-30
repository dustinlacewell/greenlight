/** `greenlight elements`: the list, the search, and the changes a crew makes to it. */
import { expect, it } from 'vitest';
import { closest } from '../../../core/rules/elements-find.ts';
import { studio } from './studio.ts';

const LIST = 'studio/vision/timeline.json';
const element = (id: string, name: string, line: string, more: object = {}) => ({ id, name, line, where: [], ...more });
function harbour() {
  const s = studio();
  s.put(LIST, JSON.stringify({
    sections: [{ id: 'day', scenes: [{ id: 'harbour', shots: [{ id: 'first-boat', name: 'The first boat', uses: ['fog'] }] }] }],
    elements: [element('fog', 'Harbour fog', 'Fog that comes in off the water.'), element('boat', 'Red boat', 'A boat with a red hull.', { uses: ['fog'] })],
  }, null, 1));
  return { ...s, list: () => JSON.parse(s.read(LIST)) };
}

it('prints the list, and who uses each', async () => {
  expect((await harbour().call('elements')).out).toBe(
    'fog: Harbour fog\n  Fog that comes in off the water.\n  used by: first-boat, boat\nboat: Red boat\n  A boat with a red hull.\n  used by: nothing');
});

it('finds by name, sentence and the names of what it is linked to', async () => {
  const { call } = harbour();
  const found = async (...words: string[]) => (await call('elements', ...words)).out.split('\n').filter((l) => !l.startsWith(' ')).map((l) => l.split(':')[0]);
  expect(await found('HULL')).toEqual(['boat']);
  expect(await found('first boat')).toEqual(['fog']);
  expect(await found('red')).toEqual(['fog', 'boat']);
  expect((await call('elements', 'snow')).out).toBe('No element is found by: snow');
});

it('tells the closest ones by shared words', () => {
  const all = [element('a', 'Fog over the harbour', ''), element('b', 'Red boat', '')];
  expect(closest(all, 'Harbour fog', '').map((e) => e.id)).toEqual(['a']);
  expect(closest(all, 'Boats', '').map((e) => e.id)).toEqual(['b']);
});

it('adds one with its own folders and the places given, and says which come close', async () => {
  const { call, list } = harbour();
  const said = await call('elements', 'add', 'Fog over the harbour', 'The same, seen from above.', '--where', 'studio/output/harbour/fog');
  expect(said).toMatchObject({ code: 0, out: 'added: fog-over-the-harbour\nclosest there were already:\nfog: Harbour fog\n  Fog that comes in off the water.' });
  expect(list().elements[2]).toEqual(element('fog-over-the-harbour', 'Fog over the harbour', 'The same, seen from above.',
    { where: ['studio/output/harbour/fog', 'studio/output/elements/fog-over-the-harbour', 'studio/areas/elements/fog-over-the-harbour'] }));
});

it('renames several at once or none, and the old name still finds it', async () => {
  const { call, read, list } = harbour();
  const before = read(LIST);
  expect(await call('elements', 'rename', 'fog', 'Sea mist', 'snow', 'Snow')).toMatchObject({ code: 1, err: 'there is no element "snow". Nothing was renamed.' });
  expect(read(LIST)).toBe(before);
  expect((await call('elements', 'rename', 'fog', 'Sea mist', 'boat', 'Blue boat')).out).toBe('renamed fog: Harbour fog -> Sea mist\nrenamed boat: Red boat -> Blue boat');
  expect(list().elements.map((e: any) => [e.name, e.was])).toEqual([['Sea mist', ['Harbour fog']], ['Blue boat', ['Red boat']]]);
  expect((await call('elements', 'harbour fog')).out).toContain('fog: Sea mist (was: Harbour fog)');
});

it('sets what a thing is made with, and refuses a ring', async () => {
  const { call, list } = harbour();
  expect((await call('elements', 'uses', 'first-boat', 'boat', 'fog')).out).toBe('first-boat is made with boat, fog');
  expect(await call('elements', 'uses', 'fog', 'boat')).toMatchObject({ code: 1, err: expect.stringContaining('would form a ring') });
  expect((await call('elements', 'uses', 'first-boat')).out).toBe('first-boat is made with nothing');
  expect(list().sections[0].scenes[0].shots[0]).not.toHaveProperty('uses');
});

it('says so where there is no list of shots', async () => {
  const { call } = studio();
  expect(await call('elements')).toEqual({ code: 1, out: '', err: 'This production keeps no list of shots (studio/vision/timeline.json), so it has no elements.' });
});
