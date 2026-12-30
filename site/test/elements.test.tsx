/** The elements: the way back to where one came from, the search, the close names, the index, and the page of one, all from the harbour film. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { Element, Media, Shot, State } from '../shared/types.ts';

vi.hoisted(() => {
  const never = { matches: false, addEventListener() {}, removeEventListener() {} };
  const document = { createElement: () => ({ pause() {}, load() {}, addEventListener() {}, removeEventListener() {}, removeAttribute() {} }), addEventListener() {}, removeEventListener() {}, querySelector: () => null };
  Object.assign(globalThis, { document, window: { addEventListener() {}, removeEventListener() {}, matchMedia: () => never }, matchMedia: () => never, location: { hostname: 'film.example.com', pathname: '/', search: '' } });
});
/** A page is drawn here once and never again: what it would listen to is read as it stands. */
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return { ...react, useSyncExternalStore: <T,>(on: (f: () => void) => () => void, get: () => T) => react.useSyncExternalStore(on, get, get) };
});

import { chainOf, elementAddress, fromHere, userAddress, wayBack } from '../src/element/address.ts';
import { ElementPage } from '../src/element/ElementPage.tsx';
import { closeTo, searched } from '../src/element/search.ts';
import { newestElements } from '../src/element/versions.ts';
import { indexOf } from '../src/film-index.ts';
import { NO_FILM } from '../src/no-film.ts';
import { currentOf, shotVersions } from '../shared/takes.ts';
import { parse } from '../src/route.ts';
import { ShotPage } from '../src/shot/page/ShotPage.tsx';
import { useSteering } from '../src/steering.ts';

afterAll(() => { vi.unstubAllGlobals(); });

const film = (path: string, at: number, more: Partial<Media> = {}): Media => ({ path, kind: 'video', mtime: at, size: 1, shownAt: at, seconds: 4, ...more });
const shot = (id: string, name: string, more: Partial<Shot> = {}): Shot => ({ id, name, seconds: 0, state: 'test', line: '', media: [], pages: [], ...more });
const element = (id: string, name: string, more: Partial<Element> = {}): Element => ({ id, name, line: '', media: [], pages: [], ...more });

const state: State = {
  ...NO_FILM, title: 'The Harbour', editable: true,
  sections: [{ id: 'day', name: 'The day', scenes: [{ id: 'harbour', name: 'The harbour', seconds: 60, domain: 'harbour', knows: '', shelf: [], shots: [
    shot('first-boat', 'The first boat', { uses: ['fog', 'gone'], media: [film('boat.mp4', 1), film('shared.mp4', 1)] }),
    shot('quay', 'The empty quay'),
  ] }] }],
  elements: [
    element('fog', 'Harbour fog', { was: ['The grey'], line: 'Fog that comes in off the water and parts round a mast.', uses: ['noise'],
      media: [film('fog-1.mp4', 2), film('fog-2.mp4', 5), film('fog-try.mp4', 9, { shownAt: undefined }), film('shared.mp4', 1)] }),
    element('noise', 'Drifting noise', { line: 'Slow grey noise.', media: [film('noise.png', 3, { kind: 'image' })] }),
    element('gull', 'Gull calls', { line: 'Gulls over the water.', media: [film('gull.wav', 7, { kind: 'audio' })] }),
  ],
};
const index = indexOf(state);
const names = (list: { name: string }[]) => list.map((x) => x.name);

describe('the way back', () => {
  const way = (id: string, from: string[] = []) => wayBack(index, id, from).map((s) => [s.name, s.to]);
  it('of a shot is its scene', () => expect(way('first-boat', ['fog'])).toEqual([['The harbour', '/scene/harbour']]));
  it('of an element opened from a shot is the scene and the shot', () =>
    expect(way('fog', ['first-boat'])).toEqual([['The harbour', '/scene/harbour'], ['The first boat', '/shot/first-boat']]));
  it('of one opened from another element is that one\'s way and then it', () => {
    expect(way('noise', ['first-boat', 'fog'])).toEqual([['The harbour', '/scene/harbour'], ['The first boat', '/shot/first-boat'], ['Harbour fog', '/element/fog?from=first-boat']]);
    expect(way('noise', ['fog'])).toEqual([['Elements', '/elements'], ['Harbour fog', '/element/fog']]);
  });
  it('of one opened from the tab or from an address is Elements', () => expect(way('fog')).toEqual([['Elements', '/elements']]));
  it('passes over what is unknown, what goes round, and what stands before a shot', () => {
    expect(chainOf(index, 'noise', ['nothing', 'fog', 'noise', 'fog'])).toEqual(['fog']);
    expect(chainOf(index, 'noise', ['gull', 'first-boat', 'fog'])).toEqual(['first-boat', 'fog']);
    expect(way('fog', ['fog'])).toEqual([['Elements', '/elements']]);
  });
  it('is carried in the address, with the version on the screen', () => {
    const at = elementAddress('noise', ['first-boat', 'fog'], 'noise.png');
    expect(at).toBe('/element/noise?from=first-boat&from=fog&v=noise.png');
    const route = parse('/element/noise', at.slice(at.indexOf('?')));
    expect([route.view, route.id, route.query.getAll('from'), route.query.get('v')]).toEqual(['element', 'noise', ['first-boat', 'fog'], 'noise.png']);
    expect(parse('/elements', '').view).toBe('elements');
  });
  it('grows by the page one is on, and shortens when one goes back up', () => {
    expect([fromHere(index, 'first-boat', ['fog']), fromHere(index, 'fog', ['first-boat'])]).toEqual([['first-boat'], ['first-boat', 'fog']]);
    expect(userAddress(index, 'fog', ['first-boat', 'fog'])).toBe('/element/fog?from=first-boat');
    expect([userAddress(index, 'fog', []), userAddress(index, 'first-boat', ['fog'])]).toEqual(['/element/fog', '/shot/first-boat']);
  });
});

describe('the index', () => {
  it('knows the element of a file, and a shot wins where it lies in both', () =>
    expect(['fog-1.mp4', 'fog-try.mp4', 'shared.mp4', 'none.mp4'].map((f) => index.versionedWithFile(f)?.id)).toEqual(['fog', 'fog', 'first-boat', undefined]));
  it('names and links an element, and knows what is made with what', () => {
    expect([index.nameOf('fog'), index.href('fog'), index.element('fog')?.name]).toEqual(['Harbour fog', '/element/fog', 'Harbour fog']);
    expect(names(index.madeWith(index.shot('first-boat')!))).toEqual(['Harbour fog']);
    expect([names(index.usedBy('fog')), names(index.usedBy('noise'))]).toEqual([['The first boat'], ['Harbour fog']]);
  });
});

describe('the versions of an element', () => {
  it('are what was shown, films, pictures and sounds, numbered as they were made', () => {
    expect(shotVersions(index.element('fog')!, {}).map((v) => [v.media.path, v.n, v.current])).toEqual([['fog-2.mp4', 3, true], ['fog-1.mp4', 2, false], ['shared.mp4', 1, false]]);
    expect([currentOf(index.element('noise')!, {})?.path, currentOf(index.element('gull')!, {})?.path]).toEqual(['noise.png', 'gull.wav']);
    expect(currentOf(index.element('fog')!, { fog: 'fog-1.mp4' })?.path).toBe('fog-1.mp4');
  });
  it('put the element with the newest one first', () => expect(names(newestElements(state.elements, {}))).toEqual(['Gull calls', 'Harbour fog', 'Drifting noise']));
});

describe('the search', () => {
  const found = (words: string) => names(searched(state.elements, index, words));
  it('goes over the name, the earlier names, the line, and what is linked, all words in any order', () => {
    expect([found(''), found('fog harbour'), found('the grey'), found('mast')]).toEqual([names(state.elements), ['Harbour fog', 'Drifting noise'], ['Harbour fog'], ['Harbour fog']]);
    expect([found('boat'), found('harbour drifting'), found('fog noise'), found('fog gull')]).toEqual([['Harbour fog'], ['Harbour fog', 'Drifting noise'], ['Harbour fog', 'Drifting noise'], []]);
  });
  it('shows up to three close ones while a new one is named', () => {
    const close = (name: string) => names(closeTo(state.elements, name));
    expect([close('Morning fog'), close('Gull'), close('Grey water'), close('the'), close('Lantern')]).toEqual([['Harbour fog'], ['Gull calls'], ['Harbour fog'], [], []]);
    expect(closeTo([1, 2, 3, 4].map((n) => element(`f${n}`, `Fog ${n}`)), 'fog')).toHaveLength(3);
  });
});

describe('the page', () => {
  const steering = useSteering;
  function Of({ path, search = '' }: { path: string; search?: string }) {
    const route = parse(path, search);
    const page = { film: state, index, route, steering: steering() };
    return route.view === 'element' ? <ElementPage {...page} element={index.element(route.id)!} /> : <ShotPage {...page} shot={index.shot(route.id)!} />;
  }
  const html = (path: string, search?: string) => renderToStaticMarkup(createElement(Of, { path, search }));
  const heads = (page: string) => [...page.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((m) => m[1]);
  it('of an element has its versions, its elements and what uses it', () => {
    const page = html('/element/fog', '?from=first-boat');
    expect(heads(page)).toEqual(['Versions', 'Elements', 'Used in']);
    expect(page).toContain('Version 3');
    expect(page).toContain('Drifting noise');
    expect(page).toContain('href="/shot/first-boat"');
    expect(page).toContain('aria-label="The way back"');
  });
  it('of a shot has its elements', () => expect(heads(html('/shot/first-boat'))).toEqual(['Versions', 'Elements']));
  it('of a shot with no elements has no such heading', () => expect(heads(html('/shot/quay'))).toEqual([]));
});
