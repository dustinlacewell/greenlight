import { describe, expect, it } from 'vitest';
import type { Entry, Media, Shot } from '../shared/types.ts';
import { giveMark, givenMarks, takeMark, wornBy } from '../src/deck/worn.ts';
import { stillPicked } from '../src/desk/judge/picked.ts';
import { askAbout } from '../src/desk/judge/queue.ts';
import { pageNamed, PLACES, placeOf } from '../src/desk/places.ts';
import { CREW_SHELVES, listAt, WORD_SHELVES } from '../src/desk/shelves.ts';
import { newAddress } from '../shared/old-addresses.ts';
import { shotStanding, standingWords } from '../src/desk/standing.ts';
import { byDay, pairsOf } from '../src/desk/words/pairs.ts';
import { parse } from '../src/route.ts';

const film = (path: string, more: Partial<Media> = {}): Media => ({ path, kind: 'video', size: 1, mtime: 1, ...more });
const shot = (media: Media[], more: Partial<Shot> = {}): Shot =>
  ({ id: 's', name: 'S', seconds: 10, state: 'test', line: '', media, pages: [], ...more });
const none = { waits: new Set<string>(), making: new Set<string>() };
const entry = (more: Partial<Entry>): Entry => ({ id: 'e', kind: 'patron', who: 'patron', ts: 1000, when: '2026-12-26 10:00', body: '', links: [], ...more });

describe('how a shot stands', () => {
  const words = (s: Shot, marked = none) => standingWords(shotStanding(s, marked));
  it('says one thing: waiting, then their mark, then being made', () => {
    const liked = shot([film('a.mp4', { grade: 'liked', shownAt: 5 })]);
    expect(words(liked, { waits: new Set(['s']), making: new Set(['s']) })).toBe('waits for you');
    expect(words(liked, { waits: new Set(), making: new Set(['s']) })).toBe('liked');
    expect(words(shot([film('a.mp4')]), { waits: new Set(), making: new Set(['s']) })).toBe('being made');
  });
  it('never says "no film yet" of a shot that has a film, sent or not', () => {
    expect(words(shot([film('a.mp4')]))).toBe('has a film');
    expect(words(shot([]))).toBe('no film yet');
  });
  it('says refused when the newest judged film was refused', () => {
    expect(words(shot([film('a.mp4', { grade: 'loved', shownAt: 1 }), film('b.mp4', { grade: 'refused', shownAt: 9 })]))).toBe('refused');
  });
});

describe('the places', () => {
  const at = (path: string, search = '') => {
    const route = parse(path, search);
    return [placeOf(route), pageNamed(route)];
  };
  it('has all that is worked on at "/", Judge at "/judge" and the film at "/film"', () => {
    expect(at('/')).toEqual(['home', undefined]);
    expect(at('/now/wall/media')).toEqual(['home', undefined]);
    expect(at('/judge')).toEqual(['judge', undefined]);
    expect(at('/film')).toEqual(['film', undefined]);
    expect(at('/shot/s')).toEqual(['film', undefined]);
  });
  it('opens each place, and each list at its own address, in the place it belongs to', () => {
    for (const place of PLACES) expect(at(place.to)[0]).toBe(place.id);
    for (const shelf of CREW_SHELVES) expect(at(shelf.to)).toEqual(['departments', shelf.name]);
    for (const shelf of WORD_SHELVES) expect(at(shelf.to)).toEqual(['director', shelf.name]);
    expect(at('/hearts')).toEqual(['loved', undefined]);
    expect(at('/departments/research/tides/a/x')).toEqual(['departments', 'What we know']);
    expect(at('/departments/light')).toEqual(['departments', undefined]);
  });
  it('the old Library opens the departments, which keep most of its lists', () => expect(at(newAddress('/library'))).toEqual(['departments', undefined]));
  it('opens the first page where the address names none it knows', () => expect(at('/words/nothing')).toEqual(['director', 'Your words']));
  it('a list is the same one whatever is opened beside it', () => {
    expect(listAt('/studio/talks?q=arm&page=a')).toBe('/studio/talks?q=arm');
    expect(listAt('/studio/owned?part=a/b')).toBe('/studio/owned');
  });
  it('names each place once', () => expect(new Set(PLACES.map((p) => p.to)).size).toBe(PLACES.length));
});

describe('what they said', () => {
  const now = new Date(2026, 11, 26, 23).getTime();
  const today = new Date(2026, 11, 26, 10).getTime();
  it('sets beside each word what came of it, or that nothing has yet', () => {
    const pairs = pairsOf([entry({ id: '1', body: 'x', came: { words: 'done it', ts: 2 } }), entry({ id: '2', body: 'y' }), entry({ id: '3', kind: 'shown', body: 'z' })]);
    expect(pairs.map((p) => [p.e.id, p.open, p.answer])).toEqual([['1', false, 'done it'], ['2', true, undefined]]);
  });
  it('parts the days', () => {
    const days = byDay(pairsOf([entry({ ts: today, body: 'a' }), entry({ ts: today - 86_400_000, body: 'b' })]), now).map((d) => d.day);
    expect(days.length).toBe(2);
  });
});

describe('a mark that was pressed', () => {
  const file = { path: 'worn.mp4', grade: 'liked' as const };
  it('is lit from the moment it is given, until the film says the same or it is taken back', () => {
    expect(wornBy(file)).toBe('liked');
    giveMark('worn.mp4', 'a', 'loved');
    expect(wornBy(file)).toBe('loved');
    expect(wornBy({ path: 'worn.mp4', grade: 'loved' })).toBe('loved');
    expect(givenMarks()).toEqual([]);
    giveMark('worn.mp4', 'a', 'mixed');
    takeMark('worn.mp4');
    expect(wornBy(file)).toBe('liked');
  });
  it('and not sent stands there again, unless the film has got another mark since', () => {
    expect(stillPicked({ grade: 'loved' }, undefined)).toBe('loved');
    expect(stillPicked({ grade: 'loved', over: 'liked' }, 'liked')).toBe('loved');
    expect(stillPicked({ grade: 'loved' }, 'mixed')).toBeUndefined();
    expect(stillPicked(undefined, 'mixed')).toBeUndefined();
  });
  it('changes what the page asks', () => {
    expect(askAbout()).toBe('How is it?');
    expect(askAbout('liked')).toBe('You said liked. Still so?');
  });
});
