/** History on the page: its addresses, and how it says days, rows and numbers. */
import { describe, expect, it } from 'vitest';
import type { HistoryPlace, HistoryRow } from '../shared/history.ts';
import { historyAt, readAt, saidAt } from '../src/history/address.ts';
import { behindOf, chosen, dayName, groupsOf, hoursOf, muchIn, nearName, newThings, soundName, whoOf } from '../src/history/words.ts';
import { timesOf } from '../src/history/times.ts';
import { parse } from '../src/route.ts';

const ts = (h: number, m = 0) => new Date(2026, 11, 27, h, m).getTime();
const row = (more: Partial<HistoryRow>): HistoryRow => ({ key: 'k', ts: ts(9), what: 'said', who: 'You', files: [], places: [], depts: [], ...more });
const read = (url: string) => { const [path, search = ''] = url.split('?'); return readAt(parse(path, `?${search}`)); };

describe('an address of History', () => {
  it('says the day, the tab, what is chosen and what is open, and reads back the same', () => {
    for (const at of [{}, { day: '2026-12-27' }, { day: '2026-12-27', media: true, kind: 'video' as const, shot: 'market' }, { day: '2026-12-25', row: 'said:verdict:market:Buoy close-up' },
      { day: '2026-12-27', dept: 'matter', row: 'room:harbour/the-jetty@22:57', message: 0 }, { day: '2026-12-27', row: 'order:studio/record/a & b.md' }]) {
      expect(read(historyAt(at))).toEqual(at);
    }
  });
  it('can be read by a person', () => {
    expect(historyAt({ day: '2026-12-27', media: true })).toBe('/history/2026-12-27/media');
    expect(saidAt('2026-12-25', 'verdict:market:115:Buoy close-up')).toBe('/history/2026-12-25?row=said:verdict:market:Buoy+close-up');
  });
  it('takes nothing it does not know', () => expect(read('/history/2026-12-27?kind=x&at=-1')).toEqual({ day: '2026-12-27' }));
});

describe('the parts of a day', () => {
  const at = (key: string, h: number, m = 0, hourless?: true) => row({ key, ts: ts(h, m), hourless });
  it('are always the four, each with the row it begins at', () => {
    expect(timesOf([at('a', 0, 5), at('b', 5, 59), at('c', 6), at('d', 18), at('e', 23, 59)])).toEqual([{ name: 'Night', row: 'a' }, { name: 'Morning', row: 'c' }, { name: 'Afternoon' }, { name: 'Evening', row: 'd' }]);
    expect(timesOf([]).map((t) => t.row)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('begin with a row whose hour is known, where there is one', () => {
    expect(timesOf([at('old', 12, 0, true), at('b', 13)])[2].row).toBe('b');
    expect(timesOf([at('old', 12, 0, true)])[2].row).toBe('old');
  });
});

describe('how it is said', () => {
  it('the day in words, and today and yesterday beside it', () => {
    expect(dayName('2026-12-27')).toBe('Sunday 27 December');
    expect([nearName('2026-12-27', ts(23)), nearName('2026-12-26', ts(0, 5)), nearName('2026-12-25', ts(9))]).toEqual(['Today', 'Yesterday', undefined]);
  });
  it('how much there is, never a nought', () => {
    expect(muchIn({ talks: 1, media: 12 })).toBe('1 talk, 12 pictures and films');
    expect(muchIn({ talks: 0, media: 1 })).toBe('1 picture or film');
    expect(muchIn({ talks: 0, media: 0 })).toBe('Little is left of this day');
  });
  it('a talk has two hours, everything else one, and an old mark none', () => {
    expect(hoursOf(row({ what: 'room', end: ts(9, 50) }))).toBe(`${hoursOf(row({}))} to ${hoursOf(row({ ts: ts(9, 50) }))}`);
    expect(hoursOf(row({ hourless: true }))).toBe('');
  });
  it('new things by their kind', () => {
    const file = (kind: 'image' | 'video') => ({ path: `${kind}.x`, kind, mtime: 1 });
    expect(newThings({ files: [file('image')] })).toBe('1 new picture');
    expect(newThings({ files: [file('video')], count: 9 })).toBe('9 new films');
    expect(whoOf(row({ what: 'made', who: '', files: [file('video'), file('image')] }))).toBe('2 new pictures and films');
    expect(behindOf(row({ what: 'room', count: 232 }))).toBe('232 messages');
    expect(behindOf(row({ what: 'made', count: 4 }))).toBeUndefined();
  });
  it('the menu has each scene with its shots; a choice keeps what belongs to both', () => {
    const places: HistoryPlace[] = [{ id: 'market', name: 'Market' }, { id: 'net', name: 'The net', scene: 'market' }, { id: 'garden', name: 'Garden' }];
    expect(groupsOf(places).map((g) => [g.name, g.places.map((p) => p.id)])).toEqual([['Market', ['market', 'net']], ['Garden', ['garden']]]);
    const [a, b] = [row({ places: ['market', 'net'], depts: ['matter'] }), row({ places: ['market'] })];
    expect(chosen([a, b], 'market')).toEqual([a, b]);
    expect(chosen([a, b], 'net')).toEqual([a]);
    expect(chosen([a, b], 'market', 'matter')).toEqual([a]);
  });
});

it('calls a sound by its file, in words', () => expect(soundName('studio/output/market/pier_tone-3.wav')).toBe('Pier tone 3'));
