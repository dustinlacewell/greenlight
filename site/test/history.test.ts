import { describe, expect, it } from 'vitest';
import { hourOf, saidKey, startOf, type HistoryRow } from '../shared/history.ts';
import { plainTitle } from '../shared/plain-title.ts';
import type { Shot } from '../shared/effort.ts';
import type { Entry } from '../shared/types.ts';
import { dayAnswer, dayLines, historyOf, mediaAnswer } from '../server/model/history/answers.ts';
import { departmentsOf } from '../server/model/history/departments.ts';
import { isTry } from '../server/model/history/media.ts';
import { placesOf } from '../server/model/history/places.ts';
import { programOf } from '../server/model/history/programs.ts';
import { spoken } from '../../core/formats/talk.ts';
import { firstLine, stretches } from '../server/model/history/rooms.ts';
import { filesOf, orders, rowsOf, worksOf, type HistoryFacts } from '../server/model/history/rows.ts';
import type { TalkRow } from '../server/model/studio-talks.ts';

const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T'));
const pic = (path: string, when: string): Shot => ({ path, kind: 'image', mtime: at(when) });
const verdict = (over: Partial<Entry>): Entry => ({ id: 'verdict:market:4:x', kind: 'patron', who: '', ts: at(over.when!.padEnd(16, ' 00:00')), when: '', body: '', links: [], ...over });
const talk = (page: string, title: string, start: string): TalkRow => ({ page, title, model: '', start, last: start, turns: 2, works: ['areas/harbour/pier'] });

const scenes = [{ id: 'harbour', name: 'The harbour', seconds: 0, domain: 'harbour', knows: '', shelf: ['studio/output/film/cosmology-*'], shots: [{ id: 'loop', name: 'The loop', seconds: 0, state: 'planned' as const, line: '', where: ['areas/harbour/loop'] }] }];
const places = placesOf(scenes, [], (p) => p === 'studio/areas/harbour/pier');
const depts = departmentsOf(['camera', 'light-and-air', 'sound']);
function facts(over: Partial<HistoryFacts>): HistoryFacts {
  const files = over.files ?? [];
  return { entries: [], hearts: [], steps: [], talks: [], rooms: [], files, isTry: () => false, shot: (p) => files.find((f) => f.path === p), named: () => [], about: () => undefined, places, depts, ...over };
}

describe('the talk of a room', () => {
  const page = '**22:57 director:** Welcome.\n\nA second paragraph.\n\n**23:59 light:** Yes.\n\n**00:10 sound:** No.';
  it('knows who said what, and gives the hours before midnight to the day before', () => {
    const said = spoken(page, at('2026-12-28 00:12'));
    expect(said.map((s) => [new Date(s.ts).getDate(), s.who])).toEqual([[27, 'director'], [27, 'light'], [28, 'sound']]);
    expect(said[0].text).toBe('Welcome.\n\nA second paragraph.');
  });
  it('gives a turn the day of the heading above it, whenever the page was written', () => {
    const said = spoken('# 2026-12-02\n\n**14:20 sound:** Air.\n\n# 2026-12-04\n\n**09:10 light:** Yes.\n', at('2026-12-28 00:12'));
    expect(said).toEqual([{ ts: at('2026-12-02 14:20'), who: 'sound', text: 'Air.' }, { ts: at('2026-12-04 09:10'), who: 'light', text: 'Yes.' }]);
  });
  it('reads the other two ways of naming who speaks', () => {
    expect(spoken('**The form maker, 1:36 AM.** It stands.', at('2026-12-27 02:00')).map((s) => [s.who, hourOf(s.ts)])).toEqual([['The form maker', '01:36']]);
    expect(spoken('## Matter, 14:05\nIt stands.', at('2026-12-27 15:00')).map((s) => [s.who, hourOf(s.ts)])).toEqual([['Matter', '14:05']]);
  });
  it('gives nobody the words of another when the bold goes on after the hour', () => {
    const said = spoken('**Light, 1:36 AM.** It stands.\n**The sound maker, 1:53 AM. a: ready,** the sheet.', at('2026-12-27 02:00'));
    expect(said.map((s) => [s.who, s.text])).toEqual([['Light', 'It stands.'], ['The sound maker', 'a: ready, the sheet.']]);
  });
  it('is parted by a silence, by an hour, and by midnight', () => {
    const say = (...hours: string[]) => hours.map((h) => ({ ts: at(h), who: 'light', text: 'x' }));
    expect(stretches(say('2026-12-27 20:00', '2026-12-27 20:05', '2026-12-27 20:30')).map((s) => s.length)).toEqual([2, 1]);
    expect(stretches(say('2026-12-27 23:58', '2026-12-28 00:01')).length).toBe(2);
    const long = Array.from({ length: 13 }, (_, i) => ({ ts: at('2026-12-27 20:00') + i * 300_000, who: 'light', text: 'x' }));
    expect(stretches(long).map((s) => s.length)).toEqual([12, 1]);
  });
  it('is known by the first line of the director, without the names it is said to', () => {
    const say = (who: string, text: string) => ({ ts: 1, who, text });
    expect(firstLine([say('light', 'short'), say('director', 'camera and sound: The pier must feel as old as the stone itself.')], depts.voices)).toBe('The pier must feel as old as the stone itself.');
    expect(firstLine([say('light', 'Yes.'), say('light', 'The pier is dark because the lamp stands behind the door.')], depts.voices)).toBe('The pier is dark because the lamp stands behind the door.');
  });
});

describe('the rows of a day', () => {
  it('has one row for an order that went to several', () => {
    const all = [talk('a.md', 'Room: camera', '2026-12-27 20:00'), talk('b.md', 'Room: sound', '2026-12-27 20:01'), talk('c.md', 'Room: light', '2026-12-27 22:00'), talk('d.md', 'The stone', '2026-12-27 20:02')];
    expect(orders(all).map((g) => g.map((t) => t.page))).toEqual([['a.md', 'b.md'], ['d.md'], ['c.md']]);
    const [first] = rowsOf(facts({ talks: all }));
    expect(first).toMatchObject({ key: 'orders:a.md', name: 'Room', words: 'Camera, Sound', count: 2, depts: ['camera', 'sound'], places: ['harbour', 'harbour/pier'] });
  });
  it('puts remarks on one work into one row, with the verdict in front', () => {
    const file = 'studio/output/harbour/pier/a.png';
    const rows = rowsOf(facts({ files: [pic(file, '2026-12-27 19:00')], entries: [
      verdict({ id: 'note:1', when: '2026-12-27 20:00', body: 'a spot', note: { file } as Entry['note'] }), verdict({ id: 'verdict:harbour:3:a.png', when: '2026-12-27 20:04', body: 'Bravo.', grade: 'loved', file }),
    ] })).filter((r) => r.what === 'said');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ words: 'Bravo.', grade: 'loved', count: 2, entries: ['note:1', 'verdict:harbour:3:a.png'] });
  });
  it('keeps hearts given in one breath to two shots apart, each with its own pictures', () => {
    const [loop, pier, loop2] = ['studio/output/harbour/loop/a.png', 'studio/output/harbour/pier/b.png', 'studio/output/harbour/loop/c.png'];
    const f = facts({ files: [loop, pier, loop2].map((p) => pic(p, '2026-12-28 02:50')), hearts: [loop, pier, loop2].map((file) => ({ file, at: '2026-12-28 03:00', same: true })) });
    const rows = rowsOf(f).filter((r) => r.what === 'heart');
    expect(rows.map((r) => [r.places.at(-1), filesOf(f, r).map((s) => s.path)]).sort()).toEqual([['harbour/pier', [pier]], ['loop', [loop, loop2]]]);
    expect(new Set(rows.map((r) => r.key)).size).toBe(2);
  });
  it('says no hour where only the day is known', () => {
    const file = 'studio/output/film/near-1.png';
    const f = facts({ files: [pic(file, '2026-12-25 19:55')], entries: [verdict({ id: 'verdict:market:115:Buoy close-up', title: 'Buoy close-up', when: '2026-12-25', body: 'LIKE A REAL TIDE', grade: 'loved', file }),
      verdict({ id: 'verdict:market:1:Old', title: 'Old', when: '2026-12-25', body: 'no', file: 'gone.png' })], hearts: [{ file, at: '2026-12-25 00:00', same: true }] });
    const rows = rowsOf(f);
    expect(rows.map((r) => [r.name, r.hourless, r.what])).toEqual([['Old', true, 'said'], ['Buoy close-up', true, 'said']]);
    expect(rows[1].key).toBe('said:verdict:market:Buoy close-up');
    expect(worksOf(rows)).toEqual([{ file: f.files[0], name: 'Buoy close-up', grade: 'loved', row: rows[1].key }]);
    const [day] = dayLines(historyOf(f, rows));
    expect(day).toMatchObject({ day: '2026-12-25', media: 1, words: 2, loved: [{ path: file, name: 'Buoy close-up' }] });
    expect(day.faces[0].path).toBe(file);
  });
  it('gathers the pictures nobody told of by place and hour, and says who made them where a room is', () => {
    const files = [pic('studio/output/harbour/pier/camera-rope-1.png', '2026-12-27 20:00'), pic('studio/output/harbour/pier/light-1.png', '2026-12-27 20:40'), pic('studio/output/harbour/pier/light-2.png', '2026-12-27 21:30')];
    const f = facts({ files, rooms: [{ path: 'studio/areas/harbour/pier/room/talk.md', title: 'The pier', said: [] }] });
    const rows = rowsOf(f);
    expect(rows.map((r) => [r.key, r.count, r.depts])).toEqual([['made:harbour/pier@20:00', 2, ['camera', 'light-and-air']], ['made:harbour/pier@21:30', 1, ['light-and-air']]]);
    const h = historyOf(f, rows);
    expect(mediaAnswer(f, h, '2026-12-27').media.map((s) => s.path)).toEqual(files.map((s) => s.path).reverse());
    expect(dayAnswer(f, h, '2026-12-27')).toMatchObject({ media: 3, places: [{ id: 'harbour' }, { id: 'harbour/pier', name: 'Pier' }], depts: [{ id: 'camera' }, { id: 'light-and-air' }], earlier: undefined });
  });
  it('hides nothing of a crowded hour: the row tells how many, and all of them lie behind it, works before tries', () => {
    const files = Array.from({ length: 9 }, (_, i) => pic(`studio/output/harbour/pier/${i % 3 ? '' : 'tries/'}${i}.png`, `2026-12-27 20:0${i}`));
    const f = facts({ files, isTry: (p) => p.includes('/tries/') });
    const [row] = rowsOf(f);
    expect([row.files.map((s) => s.path.slice(-5)), row.of, row.count, hourOf(row.ts)]).toEqual([['8.png', '7.png', '5.png', '4.png'], 9, 9, '20:08']);
    expect(filesOf(f, row).map((s) => s.path.slice(-5))).toEqual(['8.png', '7.png', '5.png', '4.png', '2.png', '1.png', '6.png', '3.png', '0.png']);
    const day = mediaAnswer(f, historyOf(f, rowsOf(f)), '2026-12-27').media;
    expect([day.length, day.filter((s) => s.try).length]).toEqual([9, 3]);
  });
  it('a picture that a room named has its own place among the new ones', () => {
    const s = pic('studio/output/harbour/pier/camera-1.png', '2026-12-27 20:00');
    const room = { path: 'studio/areas/harbour/pier/room/talk.md', title: 'The pier', said: [{ ts: at('2026-12-27 20:01'), who: 'camera', text: s.path }] };
    expect(rowsOf(facts({ files: [s], rooms: [room], named: () => [{ name: s.path, shot: s }] })).map((r) => r.what)).toEqual(['made', 'room']);
  });
  it('all pictures of a long step lie behind it', () => {
    const files = Array.from({ length: 6 }, (_, i) => pic(`studio/output/harbour/pier/${i}.png`, '2026-12-27 20:00'));
    const f = facts({ files, steps: [{ key: 'step:1', ts: at('2026-12-27 21:00'), who: 'light', words: 'x', files: files.map((s) => s.path) }] as HistoryFacts['steps'] });
    const row = rowsOf(f).find((r) => r.what === 'step')!;
    expect([row.files.length, row.of, filesOf(f, row).length]).toEqual([4, 6, 6]);
  });
  it('answers for a day on which nothing happened', () => {
    const f = facts({});
    expect(dayAnswer(f, historyOf(f, []), '2026-12-20')).toMatchObject({ rows: [], works: [], media: 0 });
  });
  it('gives two rows of one name two names', () => {
    const e = { when: '2026-12-27', title: 'Same', body: 'x' };
    const keys = rowsOf(facts({ entries: [verdict({ ...e, id: 'verdict:market:1:Same' }), verdict({ ...e, id: 'verdict:market:2:Same' })] })).map((r: HistoryRow) => r.key);
    expect(keys).toEqual(['said:verdict:market:Same', 'said:verdict:market:Same~2']);
  });
});

describe('small rules', () => {
  it('a place is the shot, else the scene by its shelf, else its folder', () => {
    expect(places.ofPath('studio/output/harbour/loop/x/1.png')).toEqual(['harbour', 'loop']);
    expect(places.ofPath('studio/output/film/cosmology-web.png')).toEqual(['harbour']);
    expect(places.ofPath('studio/areas/harbour/pier/room/talk.md')).toEqual(['harbour', 'harbour/pier']);
    expect(places.ofPath('cache/x.png')).toEqual([]);
  });
  it('a try is named as one, unless it was shown or judged', () => {
    const files = [pic('a/try/1.png', '2026-12-27 10:00'), pic('a/try/2.png', '2026-12-27 10:00'), pic('a/3.png', '2026-12-27 10:00')];
    expect(files.map((f) => isTry(f.path, new Set(['a/try/2.png'])))).toEqual([true, false, false]);
  });
  it('a title that is a file name is no name', () => {
    expect(['Buoy close-up', 'ROPE: rope-2-full.mp4', 'buoy-try', 'far-off-rough.mp4', "Keeper's Wall: option 1", ''].map(plainTitle)).toEqual(['Buoy close-up', undefined, undefined, undefined, undefined, undefined]);
  });
  it('a word of theirs keeps its name when the pages grow', () => {
    expect(saidKey('verdict:market:115:Buoy close-up')).toBe(saidKey('verdict:market:116:Buoy close-up'));
    expect(hourOf(startOf('2026-12-25'))).toBe('00:00');
  });
  it('the program of a work is the one its page names beside it, and nobody guesses', () => {
    const text = '| work | program |\n|---|---|\n| Buoy (`studio/output/film/near-1.png`) | `fret/shed.cu` |\n| Tissue (`.../near-2.png`) | gone |\n\nThe net (`.../market/show/1.mp4`; program `show/still.py`).';
    const there = (p: string) => ['studio/areas/market/fret/shed.cu', 'studio/areas/market/show/still.py'].includes(p);
    const of = (file: string) => programOf(file, [{ place: 'market', text }], there);
    expect(of('studio/output/film/near-1.png')).toBe('studio/areas/market/fret/shed.cu');
    expect(of('studio/output/film/near-2.png')).toBeUndefined();
    expect(of('studio/output/market/show/1.mp4')).toBe('studio/areas/market/show/still.py');
    expect(of('studio/output/garden/show/1.mp4')).toBeUndefined();
  });
});
