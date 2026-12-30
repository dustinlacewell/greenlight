/** Folders from before the areas: what they love and judged there still belongs to its area, and opens. */
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { link } from '../server/model/link.ts';
import { placesOf } from '../server/model/history/places.ts';
import { assemble } from '../server/model/assemble.ts';
import { withProduction } from '../server/http/page.ts';
import { forThread, inThread, production, readSettings } from '../server/production.ts';
import { filmTree } from '../server/read/film-tree.ts';
import { looked } from '../server/read/looked.ts';
import { readLookBack } from '../server/read/lookback.ts';
import { inAnyArea, inAreas, olderFolders, useOlder } from '../shared/folders.ts';
import { indexOf } from '../src/film-index.ts';
import { sceneOfFile } from '../src/heart/shelf.ts';
import { fixture, PNG } from './fixture.ts';

const OLD = 'work/shots/opening/arch/arch-3.png';
const g = fixture();
g.put(OLD, PNG);
g.put('work/shots/opening/arch/talk.md', '## light, 02:58\nThe arch is too thin.\n');
g.put('work/shots/how.md', '# How');
afterAll(() => g.remove());
afterEach(() => { useOlder(); production.extras = {}; });

describe('an older folder', () => {
  it('is a list of folders inside the production', () => {
    const of = (older: unknown) => readSettings(JSON.stringify({ site: { older } }), '/x').production.extras.older;
    expect([of(['work/shots/']), of([]), of(undefined)]).toEqual([['work/shots'], undefined, undefined]);
    for (const wrong of ['work/shots', ['../x']]) expect(() => of(wrong)).toThrow('site.older');
  });
  it('is told to the threads and to the page', () => {
    production.extras = { older: ['work/shots'] };
    inThread(forThread('/x'));
    expect(olderFolders()).toEqual(['work/shots']);
    expect(withProduction('<title>x</title>')).toContain('&quot;older&quot;:[&quot;work/shots&quot;]');
    production.extras = {};
    expect(withProduction('<title>x</title>')).not.toContain('&quot;older');
  });
  it('is laid out like the areas, and is none of them', () => {
    expect(inAnyArea(OLD)).toBeUndefined();
    useOlder(['work/shots']);
    expect([inAnyArea(OLD), inAreas(OLD), inAnyArea('work/shotsmore/x.png')]).toEqual(['opening/arch/arch-3.png', undefined, undefined]);
  });
  it('what lies there is of its scene, on the server and on the shelf of hearts', () => {
    // Where a scene is not called as its area is, only the area tells.
    const film = structuredClone(assemble(g.root));
    film.sections[0].scenes[0].id = 'front';
    const scene = () => sceneOfFile('work/shots/opening/x/other.png', film, indexOf(film))?.id;
    expect([link(filmTree(g.root), { file: OLD }), scene()]).toEqual([[], undefined]);
    useOlder(['work/shots']);
    expect([link(filmTree(g.root), { file: OLD }), scene()]).toEqual([['opening'], 'front']);
  });
  it('History knows the area, and makes no place of what is none', () => {
    const scenes = filmTree(g.root).sections.flatMap((s) => s.scenes);
    const of = (path: string) => placesOf(scenes, [], () => true).ofPath(path);
    expect(of(OLD)).toEqual([]);
    useOlder(['work/shots']);
    expect([of(OLD)[0], of('work/shots/how.md'), of('work/shots/nowhere/x/1.png')]).toEqual(['opening', [], []]);
  });
  it('its talk, its pictures and what look-backs say of it are read', async () => {
    const talks = () => assemble(g.root).entries.filter((e) => e.body.includes('too thin')).map((e) => e.links);
    const back = () => readLookBack(`---\nwhat: x\n---\nIn ${OLD}.`).places;
    expect([talks(), back()]).toEqual([[], []]);
    useOlder(['work/shots']);
    expect([talks(), back()]).toEqual([[['opening']], [OLD]]);
    const h = fixture();
    h.put(OLD, PNG);
    expect((await looked(h.root)).all.some((f) => f.path === OLD)).toBe(true);
    h.remove();
  });
});
