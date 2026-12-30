/** What one says on a shot's page and where it goes, what was said there, the pair side by side, and the keys. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Media, Shot } from '../shared/types.ts';
import type { Said, Thread } from '../shared/threads.ts';
import { PATRON } from '../../core/formats/feed.ts';

vi.hoisted(() => { (globalThis as { window?: unknown }).window = { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }; });
import { isShotPage } from '../src/desk/film/FilmPage.tsx';
import { parse } from '../src/route.ts';
import { roomKeys } from '../src/room/keys.ts';
import { shotKeysTold } from '../src/shot/page/keys.ts';
import { pairOf } from '../src/shot/page/More.tsx';
import { lettersOf, pressed, ready, type Given } from '../src/room/say.ts';
import { shelfOf } from '../src/shot/page/shelf.ts';
import { about, postsOf, spokenAt } from '../src/room/spoken.ts';

describe('what is sent when Send is pressed', () => {
  const send = (more: Partial<Given>) => lettersOf({ film: true, words: false, drawn: false, waits: false, ...more });
  it.each<[string, Partial<Given>, string[]]>([
    ['nothing', {}, []],
    ['a mark without words', { grade: 'loved' }, ['answer']],
    ['a mark with words about the whole', { grade: 'loved', words: true }, ['answer']],
    ['a mark, and words about one second', { grade: 'mixed', words: true, second: 4 }, ['mark', 'note']],
    ['a mark, where a second is held and nothing is said', { grade: 'mixed', second: 4 }, ['answer']],
    ['words', { words: true, second: 4 }, ['note']],
    ['words about what waits in Judge', { words: true, waits: true }, ['answer']],
    ['a mark and words on a point: the point stays with the words', { film: false, grade: 'liked', words: true, point: true }, ['mark', 'note']],
    ['words on a point of what waits are a note there', { film: false, words: true, point: true, waits: true }, ['note']],
    ['a drawing on a film', { drawn: true, words: true, second: 4 }, ['frame']],
    ['a mark and a drawing on a film', { drawn: true, grade: 'liked' }, ['frame', 'mark']],
    ['a drawing on a still', { film: false, drawn: true }, ['frame']],
    ['a mark and a drawing on a still', { film: false, drawn: true, grade: 'liked' }, ['answer']],
  ])('%s', (_, given, letters) => expect(send(given)).toEqual(letters));
  it('is nothing only where nothing is there', () => expect([{}, { grade: 'loved' }, { words: true }, { drawn: true }].map((g) => ready({ film: true, words: false, drawn: false, waits: false, ...g } as Given))).toEqual([false, true, true, true]));
  it('has the mark that was pressed; pressed again, the one it wore', () =>
    expect([pressed(undefined, 'mixed', 'loved'), pressed('loved', 'mixed', 'loved'), pressed('loved', 'mixed', 'mixed')]).toEqual(['loved', undefined, undefined]));
});

describe('what was said', () => {
  const said = (id: string, who: string, ts: number, more: object = {}): Said => ({ id, who, ts, words: id, ...more }) as Said;
  const own = { entry: {} };
  const thread: Thread = { id: 'shown', links: ['boat'], file: 'a.mp4', first: said('shown', 'director', 1, { showing: true }), rest: [
    said('first', PATRON, 2, { ...own, second: 4 }), said('answer', 'director', 3, { to: 'first' }), said('again', 'director', 4, { showing: true }), said('back', PATRON, 6, { ...own, to: 'answer' }), said('last', PATRON, 5, own)] };
  const other: Thread = { id: 'other', links: ['boat'], file: 'b.mp4', first: said('other', 'camera', 9, { second: 2 }), rest: [said('beneath', PATRON, 10)] };
  const posts = postsOf([other, thread]);
  it('stands alone, the newest first, with what answers it beneath it', () =>
    expect(posts.map((t) => [t.first.id, ...t.rest.map((s) => s.id)])).toEqual([['other', 'beneath'], ['last'], ['again'], ['first', 'answer', 'back'], ['shown']]));
  it('is kept whole: each word stands there once', () => expect(posts.flatMap((t) => [t.first, ...t.rest]).length).toBe(8));
  it('has a face on the strip of its film where it names a second', () => {
    expect(spokenAt(posts, 'a.mp4')).toEqual([{ id: 'first', thread: 'first', who: PATRON, second: 4, words: 'first' }]);
    expect(about(posts, 'b.mp4').map((t) => t.id)).toEqual(['other']);
  });
  it('ends where two words answer each other', () => expect(postsOf([{ ...thread, rest: [said('x', 'a', 2, { to: 'y' }), said('y', 'b', 3, { to: 'x' }), said('z', PATRON, 4, own)] }])).toHaveLength(2));
});

describe('side by side', () => {
  const film = (path: string, mtime: number): Media => ({ path, mtime, size: 1, kind: 'video', shownAt: mtime });
  const shelf = (...list: Media[]) => shelfOf({ id: 'boat', name: 'Boat', seconds: 0, state: 'test', line: '', pages: [], media: list } as Shot, { boat: 'a' });
  it('is the one on the screen beside the current one, else the current one beside the newest', () => {
    const three = shelf(film('a', 1), film('b', 2), film('c', 3));
    expect([pairOf(three, 'b'), pairOf(three, 'a'), pairOf(three, 'a still')]).toEqual([['b', 'a'], ['a', 'c'], ['a', 'c']]);
  });
  it('is not offered with one version', () => expect(pairOf(shelf(film('a', 1)), 'a')).toBeUndefined());
});

describe('the keys of the page', () => {
  afterEach(() => vi.unstubAllGlobals());
  const press = (key: string, on = '', more: object = {}, over = false, holds = false) => {
    vi.stubGlobal('document', { querySelector: () => (over ? {} : null) });
    const did: string[] = [];
    const stage = { second: 5, play: () => did.push('play'), seek: (to: number) => did.push(`seek ${to}`), mute: () => did.push('mute') };
    roomKeys({ stage: stage as never, step: (by) => did.push(`step ${by}`), whole: () => did.push('whole'), write: () => did.push('write'), letGo: () => holds, pen: () => did.push('pen'), send: () => did.push('send') })(
      { key, target: { matches: (s: string) => !!on && s.includes(on) }, preventDefault: () => did.push('taken'), ...more } as unknown as KeyboardEvent);
    return did.join(', ');
  };
  it('run the film, go a second, and go to the next one', () =>
    expect([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'm', 'f', 'n', 'd', 'Enter', 'x'].map((k) => press(k))).toEqual(
      ['taken, play', 'taken, seek 4', 'taken, seek 6', 'taken, step -1', 'taken, step 1', 'taken, mute', 'taken, whole', 'taken, write', 'taken, pen', 'taken, send', '']));
  it('are silent while one writes, with Ctrl, and under a menu or the help', () => expect([press(' ', 'textarea'), press('m', '', { ctrlKey: true }), press('m', '', {}, true)]).toEqual(['', '', '']));
  it('leave Space to a button that has the focus', () => expect(press(' ', 'button:focus-visible')).toBe(''));
  it('keep Escape from the site only where something was let go', () => expect([press('Escape', '', {}, false, true), press('Escape')]).toEqual(['taken', '']));
  it('do not tell of what may not be done', () => {
    expect(shotKeysTold(false).map(([k]) => k)).toContain('Enter');
    expect(shotKeysTold(true).map(([k]) => k)).toEqual(['Space', '← →', '↑ ↓', 'M', 'F', 'J  K']);
  });
});

it('the other pages of a shot are not its page', () =>
  expect(['/shot/boat', '/shot/boat?v=a.mp4&t=3', '/shot/boat?said=x', '/shot/boat?made', '/shot/boat?play', '/shot/boat?stranger=a', '/shot/boat/compare', '/film'].map((url) => isShotPage(parse(url.split('?')[0], url.split('?')[1] ?? ''))))
    .toEqual([true, true, true, false, false, false, false, false]));
