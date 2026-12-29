/** What the parts of the Library work out for themselves. */
import { describe, expect, it } from 'vitest';
import { ownedIn } from '../src/desk/studio/owned.ts';
import { siteOf } from '../src/refs/site-of.ts';

const part = (id: string, ...scenes: string[]) => ({ id, name: id, mtime: 0, scenes });
const shelf = { parts: [part('light/a', 'quay'), part('light/b'), part('sound/c', 'quay', 'pier')], scenes: [{ id: 'pier', name: 'The pier' }, { id: 'quay', name: 'The quay' }, { id: 'market', name: 'Market' }] };

describe('what we own', () => {
  const named = (asked?: string) => ownedIn(shelf, asked).groups.map((g) => [g.name, ...g.parts.map((p) => p.id)]);
  it('what the film uses stands before what nothing uses yet', () => expect(named()).toEqual([['Used in the film', 'light/a', 'sound/c'], ['Not used yet', 'light/b']]));
  it('one scene shows what it uses; one that uses nothing shows all', () => {
    expect(named('pier')).toEqual([['Used in The pier', 'sound/c']]);
    expect(named('market')).toEqual(named());
  });
  it('the menu has only scenes that use something', () => expect(ownedIn(shelf).places.map((p) => p.id)).toEqual(['pier', 'quay']));
  it('is empty before it has come', () => expect(ownedIn(undefined)).toEqual({ groups: [], places: [], on: undefined, count: 0 }));
});

describe('a link', () => {
  it('is known by its site', () => expect([siteOf('https://www.example.org/a/b'), siteOf('no address'), siteOf()]).toEqual(['example.org', 'link', 'link']));
});
