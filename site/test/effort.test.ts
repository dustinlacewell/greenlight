import { expect, test } from 'vitest';
import type { Shot } from '../shared/effort.ts';
import type { BoardRow, Entry } from '../shared/types.ts';
import { withBoard } from '../server/model/board-efforts.ts';
import { cameOut, cardOf, readTurns } from '../server/model/card-page.ts';
import { among, chat, plainly } from '../server/model/chat.ts';
import { joiner } from '../server/model/effort-join.ts';
import { inWork, lookable } from '../server/model/effort-media.ts';
import { finds, pageOf, tell, type Facts } from '../server/model/effort-page.ts';
import type { TalkRow } from '../server/model/studio-talks.ts';
import { readEfforts, readSteps, untilOf, type RawEffort } from '../server/read/efforts.ts';

const MIN = 60_000;
const NOW = new Date(2026, 11, 27, 3, 0).getTime();
const effort = (id: string, more: Partial<RawEffort> = {}): RawEffort => ({ id, name: id, state: 'working', now: '', shots: [], where: [], ...more });
const pic = (path: string, ago = 5): Shot => ({ path, mtime: NOW - ago * MIN, kind: /mp4$/.test(path) ? 'video' : 'image' });
const EFFORTS = [
  effort('wall', { name: "The Wall", shots: ['dune'], where: ['studio/areas/opening/timber'] }),
  effort('market', { name: 'All of Market', where: ['studio/areas/market'], state: 'paused' }),
  effort('lamp-dance', { name: 'The lamp dance', shots: ['stroll'], where: ['studio/areas/market/lamp-dance'] }),
  effort('site', { name: 'This site', where: ['site'] }),
  effort('bare', { name: 'Nothing yet', state: 'next' }),
];
const THINGS = [{ id: 'dune', where: ['studio/output/opening/arm'] }, { id: 'stroll', where: ['studio/output/film/market-journey-*', 'studio/areas/market/stroll'] }];
const entry = (more: Partial<Entry>): Entry => ({ id: 'e', kind: 'patron', who: 'x', ts: NOW - MIN, when: '', body: '', links: [], ...more });
const talk = (title: string, more: Partial<TalkRow> = {}): TalkRow => ({ page: `12-27/${title}.md`, title, model: '', start: '2026-12-27 02:30:00', last: '2026-12-27 02:40:00', turns: 2, works: [], ...more });
const facts = (more: Partial<Facts> = {}): Facts => {
  const files = more.files ?? [];
  return { now: NOW, efforts: EFFORTS, steps: [], entries: [], board: [], talks: [], things: THINGS, files, shot: (p) => files.find((f) => f.path === p), ...more };
};

test('the page of efforts: a line out of its shape is told and does not hide the others', () => {
  const { items, bad } = readEfforts(JSON.stringify({ efforts: [{ id: 'a', name: 'A', state: 'working', now: 'x', until: '04:05' }, { id: 'b', state: 'asleep' }, { id: 'a', state: 'next' }] }));
  expect(items).toEqual([{ id: 'a', name: 'A', state: 'working', now: 'x', shots: [], where: [], until: '04:05' }]);
  expect(bad).toHaveLength(2);
  expect(readEfforts('').items).toEqual([]);
  expect(readEfforts('{').bad).toHaveLength(1);
});

test('steps: one line each, a half written last line is left out', () => {
  const { items, bad } = readSteps('{"when":"2026-12-27 02:55:41","effort":"wall","who":"Maker","words":"Done.","files":["a.png","../b.png"]}\n{"when":"20');
  expect(items).toMatchObject([{ key: 'step:0', effort: 'wall', who: 'Maker', files: ['a.png'], ts: new Date(2026, 11, 27, 2, 55, 41).getTime() }]);
  expect(bad).toHaveLength(1);
});

test('an hour is the nearest one: just gone by, or after midnight', () => {
  expect(untilOf('02:50', NOW)).toBe(NOW - 10 * MIN);
  expect(untilOf('00:10', new Date(2026, 11, 26, 23, 50).getTime())).toBe(new Date(2026, 11, 27, 0, 10).getTime());
  expect(untilOf(undefined, NOW)).toBeUndefined();
});

test('a picture belongs to the deepest place that is named', () => {
  const j = joiner(EFFORTS, THINGS);
  expect(j.ofFile('studio/output/market/lamp-dance/a.png')).toBe('lamp-dance');
  expect(j.ofFile('studio/output/market/stroll/show/2.mp4')).toBe('lamp-dance');
  expect(j.ofFile('studio/output/market/net/a.png')).toBe('market');
  expect(j.ofFile('studio/output/film/market-journey-3.mp4')).toBe('lamp-dance');
  expect(j.ofFile('studio/output/opening/arm/1.png')).toBe('wall');
  expect(j.ofFile('studio/output/opening/marbles/1.png')).toBeUndefined();
});

test('a talk goes by its name first, then by where it worked', () => {
  const j = joiner(EFFORTS, THINGS);
  expect(j.ofTalk(talk('STORM lamp dance: concept', { works: ['areas/market/net'] }))).toBe('lamp-dance');
  expect(j.ofTalk(talk('Site: draw on a frame'))).toBe('site');
  expect(j.ofTalk(talk('Site: one map'))).toBe('site');
  expect(j.ofTalk(talk('The stone', { works: ['areas/opening/timber/next'] }))).toBe('wall');
  expect(j.ofTalk(talk('Something else'))).toBeUndefined();
});

test('their words go where they name it, then to the file, then to the shot', () => {
  const j = joiner(EFFORTS, THINGS);
  expect(j.ofEntry(entry({ body: 'On "The lamp dance": slower', links: ['dune'] }))).toBe('lamp-dance');
  expect(j.ofEntry(entry({ body: 'x', links: ['dune'], file: 'studio/output/market/a.png' }))).toBe('market');
  expect(j.ofEntry(entry({ body: 'x', links: ['dune'] }))).toBe('wall');
  expect(j.ofEntry(entry({ body: 'x', note: { done: false, on: 'site' } }))).toBe('site');
  expect(j.ofEntry(entry({ body: 'x' }))).toBeUndefined();
});

test('frames of a film are no pictures; one with a number in its name is', () => {
  const file = (name: string) => ({ name, mtime: NOW, size: 9 });
  const frames = Array.from({ length: 12 }, (_, i) => file(`shot-${String(i).padStart(4, '0')}.png`));
  const got = lookable([{ folder: 'a', files: [file('a-1920.png'), file('page.md'), { ...file('empty.png'), size: 0 }, ...frames] }, { folder: 'a/frames', files: [file('x.png')] }, { folder: 'a/work/cells', files: [file('y.png')] }]);
  expect(got.map((s) => [s.path, inWork(s.path)])).toEqual([['a/a-1920.png', false], ['a/work/cells/y.png', true]]);
});

test('pictures nobody told of: one line for a folder and ten minutes; none that is told, wet or a copy of before', () => {
  const files = [pic('o/a.png', 0), pic('o/b.png', 1), pic('o/c.png', 2), pic('o/told.png', 3), pic('o/d.png', 30), pic('o/earlier/e.png', 2)];
  const got = finds(files, new Set(['o/told.png']), () => 'wall', NOW);
  expect(got.map((l) => l.files.map((f) => f.path))).toEqual([['o/d.png'], ['o/b.png', 'o/c.png']]);
  expect(got[1]).toMatchObject({ of: 2, ts: NOW - MIN, effort: 'wall' });
  // more comes into the same ten minutes: it stays the same line
  const later = finds([pic('o/f.png', 0.5), ...files], new Set(['o/told.png']), () => 'wall', NOW);
  expect(later[1].key).toBe(got[1].key);
});

test('an effort with nothing in it is still a whole row', () => {
  const row = tell(facts()).rows.find((r) => r.id === 'bare')!;
  expect(row).toMatchObject({ hands: [], has: { media: 0, talk: 0, words: 0 } });
  expect([row.at, row.face, row.last]).toEqual([undefined, undefined, undefined]);
});

test('an effort: steps, showings, words and finds in one order of time', () => {
  const files = [pic('studio/output/opening/timber/new.png', 1), pic('studio/output/opening/timber/step.png', 9), pic('studio/output/opening/timber/1.mp4', 40), pic('studio/output/opening/timber/2.mp4', 40)];
  const sent = (id: string, file: string) => entry({ id, kind: 'shown', ts: NOW - 30 * MIN, body: 'Two ways', file, links: ['dune'] });
  const told = tell(facts({
    files,
    steps: [{ key: 'step:0', ts: NOW - 8 * MIN, effort: 'wall', who: 'Maker', words: 'Here.', files: [files[1].path] }],
    entries: [sent('s1', files[2].path), sent('s2', files[3].path), entry({ id: 'v', ts: NOW - 20 * MIN, body: 'Good', grade: 'liked', file: files[2].path }), entry({ id: 'empty', links: ['dune'] })],
    talks: [talk('The wall: timber')],
  }));
  expect(told.all.map((l) => [l.what, l.who, l.files.length])).toEqual([['found', undefined, 1], ['step', 'Maker', 1], ['said', 'You', 1], ['shown', 'Director', 2]]);
  const row = told.rows[0];
  expect(row).toMatchObject({ at: NOW - MIN, face: files[0], has: { media: 4, talk: 1, words: 1 }, last: { who: 'Maker' }, thing: 'dune' });
});

test('what lies in Judge waits at its effort: by its file first, then by what it is about', () => {
  const rows = tell(facts({ waits: [{ key: 'one', files: ['studio/output/opening/timber/new.png'], thing: 'stroll' }, { key: 'two', files: [], thing: 'stroll' }, { key: 'three', files: ['elsewhere/x.png'] }] })).rows;
  expect(rows.filter((r) => r.waits.length).map((r) => [r.id, r.waits])).toEqual([['wall', ['one']], ['lamp-dance', ['two']]]);
});

test('who works on it: the open rows of the board, with their talks', () => {
  const row = (who: string, due: string, closed = false): BoardRow => ({ scene: 'opening', stage: 'make', who, began: NOW - 30 * MIN, limit: 60, due, closed });
  const { rows } = tell(facts({ board: [row('wall maker', 'The next stills'), row('site builder', 'The order of this site'), row('stroll builder', 'x', true)], talks: [talk('Wall: next version, stills')], deptsOf: (job) => (job === 'wall maker' ? ['timber'] : []) }));
  expect(rows.find((r) => r.id === 'wall')!.hands).toMatchObject([{ who: 'Wall maker', depts: ['timber'], does: 'The next stills', until: NOW + 30 * MIN, talk: { title: 'Wall: next version, stills' } }]);
  expect(rows.find((r) => r.id === 'site')!.hands).toMatchObject([{ who: 'Site builder', depts: [] }]);
  expect(rows.find((r) => r.id === 'lamp-dance')!.hands).toEqual([]);
});

test('a frame they drew on is a word of theirs, also without words', () => {
  const marked = 'studio/vision/marks/dune/a.png';
  const told = tell(facts({ files: [pic(marked)], entries: [entry({ links: ['dune'], note: { marked } as Entry['note'] })] }));
  expect(told.all.filter((l) => l.what === 'said')).toMatchObject([{ effort: 'wall', files: [{ path: marked }] }]);
});

test('who made what landed: the one maker of the board at that hour, and nobody where there were two', () => {
  const row = (who: string, from: number, closed = false): BoardRow => ({ scene: 'opening', stage: 'make', who, began: NOW - from * MIN, limit: 10, due: '', closed });
  const files = [pic('studio/output/opening/timber/late.png', 5), pic('studio/output/opening/timber/early.png', 200)];
  const who = (board: BoardRow[]) => tell(facts({ files, board })).all.map((l) => l.who);
  expect(who([row('wall maker', 30)])).toEqual(['Wall maker', undefined]);
  expect(who([row('wall maker', 30), row('wall builder', 210, true)])).toEqual(['Wall maker', 'Wall builder']);
  expect(who([row('wall maker', 30), row('a wall reader', 20)])).toEqual([undefined, undefined]);
  expect(who([row('wall maker', 30), row('wall reader', 6, true)])).toEqual(['Wall maker', undefined]);
  // what was made is no word of anybody
  expect(tell(facts({ files, board: [row('wall maker', 30)] })).rows[0].last).toBeUndefined();
});

test('a row of the board finds the effort in the making: by its name, or by what both say', () => {
  const join = joiner([effort('net', { state: 'done' }), effort('motif', {}), effort('quay-gate', { now: 'The second gate gets the place and the calm of your first frame.' })], []);
  expect(join.ofHand({ who: 'two thinkers', due: 'How one motif of the net can change', scene: 'market' })).toBe('motif');
  expect(join.ofHand({ who: 'Camera', due: 'The second gate gets the size and the calm of your first frame', scene: 'the opening' })).toBe('quay-gate');
  expect(join.ofHand({ who: 'Camera', due: 'A place for the lamps', scene: 'the opening' })).toBeUndefined();
});

test('two efforts with the same shot: words on one of them are not sent to the shot', () => {
  const { rows } = tell(facts({ efforts: [effort('a', { shots: ['dune'] }), effort('b', { shots: ['dune'] })] }));
  expect(rows.map((r) => r.thing)).toEqual([undefined, undefined]);
});

test('the steps come page by page, and nothing is lost between two pages', () => {
  const steps = Array.from({ length: 70 }, (_, i) => ({ key: `step:${i}`, ts: NOW - Math.floor(i / 4) * MIN, effort: i % 2 ? 'wall' : 'site', who: 'M', words: `${i}`, files: [] }));
  const told = tell(facts({ steps }));
  const seen: string[] = [];
  let before: number | undefined;
  do { const page = pageOf(told.all, before, 30); seen.push(...page.lines.map((l) => l.key)); before = page.older; } while (before);
  expect(new Set(seen).size).toBe(70);
  expect(seen).toHaveLength(70);
  expect(pageOf([], undefined, 10)).toEqual({ lines: [], older: undefined });
});

const LOG = [
  '12-27 02:10  crane        timber, stills m9              waited     0 s, held    35 s  done',
  '12-27 02:12  market       lamp-dance, film                waited     1 s, held   120 s  done',
  '12-27 02:15  crane        timber, stills m10             waited     0 s, held    25 s  done',
  '12-27 02:20  market       loop, film                      waited     1 s, held    60 s  ended without handing on',
  '12-26 11:00  market       old, film                       waited     1 s, held    60 s  done', 'not a line'].join('\n');

test('the log of the card is read by its columns', () => {
  const turns = readTurns(LOG, new Date(NOW));
  expect(turns).toHaveLength(5);
  expect(turns[1]).toMatchObject({ who: 'market', what: 'lamp-dance, film', held: 120, done: true });
  expect(turns[3].done).toBe(false);
});

test('what came out today: a job that took several turns is one row, with the picture that landed in them', () => {
  const at = new Date(2026, 11, 27, 2, 15).getTime();
  const files: Shot[] = [{ path: 'studio/output/opening/timber/timber-m9.png', mtime: at - 10_000, kind: 'image' }, { path: 'studio/output/market/else.png', mtime: at - 5_000, kind: 'image' }];
  const got = cameOut({ now: NOW, card: { waits: [] }, turns: readTurns(LOG, new Date(NOW)), files, join: joiner(EFFORTS, THINGS) });
  expect(got.map((r) => [r.name, r.seconds, r.effort, r.broke])).toEqual([['Loop, film', 60, 'market', true], ['Timber, stills', 60, 'wall', undefined], ['Lamp-dance, film', 120, 'lamp-dance', undefined]]);
  expect(got[1].face).toBe(files[0]);
  expect(got[2].face).toBeUndefined();
});

test('the card free, and the card with work and a line behind it', () => {
  const base = { now: NOW, turns: [], files: [], join: joiner(EFFORTS, THINGS) };
  expect(cardOf({ ...base, card: { waits: [], freeSince: 5 } })).toEqual({ now: undefined, outside: undefined, freeSince: 5, waits: [], came: [] });
  const job = { key: '1', name: 'Shuts', since: NOW, thing: 'stroll', done: 3, of: 9 };
  const page = cardOf({ ...base, card: { holder: { ...job, picture: { path: 'studio/output/x.png', mtime: 1 }, guessed: true }, waits: [{ ...job, key: '2' }] } });
  expect(page.now).toMatchObject({ effort: 'lamp-dance', done: 3, of: 9 });
  // whose picture it is was only guessed: it is not shown as the card's
  expect(page.now!.face).toBeUndefined();
  expect(page.waits).toHaveLength(1);
});

test('a talk without the noise of tools: paths by their last name, no lines on time and commands', () => {
  const said = 'Look at D:/tower-film/studio/output/a/b.png and `studio/vision/notes.md`.\nBudget: 35 minutes, about 35 tool calls.\n- No git commands, delete nothing.\n<system-reminder>\nx\n</system-reminder>\nThen go on.';
  expect(plainly(said)).toBe('Look at b.png and notes.md.\n\nThen go on.');
  expect(chat([{ who: 'maker', hour: '02:10', text: 'Done.' }, { who: 'director', hour: '02:11', text: 'Budget: 5 minutes' }])).toEqual([{ who: 'maker', hour: '02:10', text: 'Done.' }]);
  expect(among([{ who: 'The form maker', time: '1:36', body: 'It stands.' }, { who: 'director', time: '', body: 'Good.' }])).toMatchObject([{ who: 'maker', name: 'The form maker', hour: '01:36' }, { who: 'director', hour: '' }]);
});

test('a piece with an open job is at work, whatever the page kept by hand says, and a job without a piece is one itself', () => {
  const row = (scene: string, who: string, closed = false): BoardRow => ({ scene, who, stage: 'look', began: NOW, limit: 60, due: 'a film', closed });
  const page = [effort('market', { state: 'paused', where: ['studio/areas/market'] }), effort('lamp', { state: 'paused', where: ['studio/areas/market/lamp'] }),
    effort('quay', { state: 'you', where: ['studio/areas/quay'] }), effort('dune', { state: 'paused', where: ['studio/areas/dune'] })];
  const facts = { rows: [row('market/lamp', 'one'), row('quay/boat', 'two'), row('hill/fire', 'three'), row('dune/arm', 'four', true)], next: [], waiting: [], shots: [], areas: [], departments: [] };
  const got = withBoard(page, facts);
  expect(got.map((e) => [e.id, e.state])).toEqual([['market', 'paused'], ['lamp', 'working'], ['quay', 'you'], ['dune', 'paused'], ['hill-fire', 'working']]);
  expect(joiner(got, []).ofHand({ who: 'lamp maker', due: 'a film', scene: 'hill/fire' })).toBe('hill-fire');
});
