/** The Film page's library and what it says where there is no picture. */
import { describe, expect, it, vi } from 'vitest';
import type { Media, Scene, Shot } from '../shared/types.ts';

vi.hoisted(() => { (globalThis as { window?: unknown }).window = { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }; });
import type { Editor } from '../src/editor/editor.ts';
import { filmKeys, keysTold } from '../src/editor/keys.ts';
import { insteadOf } from '../src/editor/Picture.tsx';
import { EVERY, find, shelves, tilesOf } from '../src/editor/tiles.ts';
import { parse } from '../src/route.ts';

const film = (path: string): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt: 1, seconds: 4 });
const shot = (id: string, name: string, media: Media[] = [], more: Partial<Shot> = {}): Shot => ({ id, name, seconds: 0, state: 'test', line: '', media, best: media[0], pages: [], ...more });
const scene = (id: string, name: string, ...shots: Shot[]): Scene => ({ id, name, seconds: 0, domain: id, knows: '', shelf: [], shots });
const crew = [
  scene('harbour', 'The harbour', shot('boat', 'The first boat', [film('new.mp4'), film('old.mp4')], { pieces: [{ name: 'The fog', media: [film('fog.mp4')] }] }), shot('lamps', 'The lamps'), shot('out', 'Dropped', [film('x.mp4')], { state: 'dropped' })),
  scene('sea', 'The sea', shot('wave', 'The wave', [film('wave.mp4')])), scene('air', 'The air'),
];

describe('the library', () => {
  const tiles = tilesOf(crew, {});
  const ids = (list = tiles) => list.map((t) => t.shot.id);
  it('has one tile for each shot, with its current version; no part, no older one', () => {
    expect(tiles.map((t) => [t.shot.id, t.film?.path])).toEqual([['boat', 'new.mp4'], ['lamps', undefined], ['wave', 'wave.mp4']]);
    expect(tilesOf(crew, { boat: 'old.mp4' })[0].film?.path).toBe('old.mp4');
  });
  it('lies scene by scene; a scene without a shot is not there', () => expect(shelves(tiles).map((s) => [s.scene.name, ids(s.tiles)])).toEqual([['The harbour', ['boat', 'lamps']], ['The sea', ['wave']]]));
  it('is found by the words of a shot or a scene, by scene, and by not being in the film', () => {
    const by = (wanted: Partial<typeof EVERY>) => ids(find(tiles, { ...EVERY, ...wanted }, new Set(['boat'])));
    expect([by({}), by({ words: ' BOAT ' }), by({ words: 'sea' }), by({ scene: 'harbour' }), by({ only: true }), by({ words: 'x' })]).toEqual([['boat', 'lamps', 'wave'], ['boat'], ['wave'], ['boat', 'lamps'], ['lamps', 'wave'], []]);
  });
});

describe('where there is no picture it says why', () => {
  const page = (more: object) => insteadOf({ tiles: [{ film: film('a') }], layout: { clips: [], scenes: [], seconds: 0, width: 0 }, fixed: false, phone: false, seen: () => ({ second: 0, name: '', sub: '' }), ...more } as unknown as Editor);
  const lies = (of?: Media, seconds = 0) => ({ layout: { clips: [{ laid: { film: of } }], scenes: [], seconds, width: 9 } });
  it.each([
    ['nothing in the film', {}, 'Drag a shot onto the line below'], ['on a phone', { phone: true }, 'Hold a shot below, then put it on the line'], ['where nothing can be changed', { fixed: true }, 'No shot is in the film yet'],
    ['nothing filmed at all', { tiles: [{}] }, 'Nothing is filmed yet'], ['a film that is gone', lies(), 'The film is gone'], ['a length that is not read', lies(film('a')), 'The film is being read'],
    ['a picture', { ...lies(film('a'), 4), seen: () => ({ media: film('a') }) }, ''],
  ])('%s', (_, more, words) => expect(page(more)).toBe(words));
});

describe('the keys alone', () => {
  vi.stubGlobal('document', { querySelector: () => null });
  const press = (key: string, on?: string, more: object = {}, fixed = false) => {
    const did: unknown[][] = [];
    const editor = new Proxy({ fixed, selected: 'chosen', letGo: undefined } as Record<string, unknown>, { get: (o, name) => (name in o ? o[name as string] : (...said: unknown[]) => { did.push([name, ...said]); }) });
    const el = { dataset: { id: 'wave', shot: 'wave' }, matches: (s: string) => s === on, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
    const target = { matches: () => false, closest: (s: string) => (on && s.split(', ').includes(on) ? el : null) };
    filmKeys(editor as unknown as Editor, () => {})({ key, target, preventDefault() {}, ...more } as unknown as KeyboardEvent);
    return did;
  };
  it('open the menu of what has the focus', () => {
    expect(press('F10', '.ed-card', { shiftKey: true })).toEqual([['shotMenu', 'wave', 12, 24]]);
    expect(press('ContextMenu', '.ed-clip')).toEqual([['clipMenu', 'wave', 12, 24]]);
    expect(press('ContextMenu')).toEqual([]);
  });
  it('open the shot, and take out the one that has the focus, else the one that is chosen', () => {
    expect([press('Enter', '.ed-card'), press('Enter', '.ed-clip'), press('Enter')]).toEqual([[['openShot', 'wave']], [['openShotOf', 'wave']], [['openShotOf', 'chosen']]]);
    expect([press('Delete', '.ed-clip'), press('Delete')]).toEqual([[['remove', 'wave']], [['remove', 'chosen']]]);
  });
  it('change nothing where nothing may be changed, and do not say that they could', () => {
    expect([press('Delete', '.ed-clip', {}, true), press('z', undefined, { ctrlKey: true, code: 'KeyZ' }, true)]).toEqual([[], []]);
    const told = (fixed: boolean) => keysTold(fixed).map(([key]) => key);
    expect(told(false)).toContain('Delete');
    expect(told(true).filter((key) => ['Delete', 'Ctrl+Z', 'Ctrl+Y'].includes(key))).toEqual([]);
  });
});

describe('an address', () => {
  it.each([['/film', 'film', 'film'], ['/scene/harbour', 'scene', 'harbour'], ['/section/day', 'film', 'film']])('%s', (path, view, id) => expect(parse(path, '')).toMatchObject({ view, id }));
});
