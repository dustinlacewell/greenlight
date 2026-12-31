/** Everything that happened, as rows in their order: facts in, rows out. Pure. */
import { areaPart, long } from '../../../shared/folders.ts';
import { dayOf, hourOf, saidKey, startOf, type HistoryRow, type Named, type Work } from '../../../shared/history.ts';
import type { Shot } from '../../../shared/effort.ts';
import { saidSomething } from '../../../shared/marked.ts';
import { splitSaid } from '../../../shared/said.ts';
import { plainTitle } from '../../../shared/plain-title.ts';
import type { Entry, Heart } from '../../../shared/types.ts';
import type { Grade } from '../../../../core/formats/verdicts.ts';
import type { Step } from '../../read/efforts.ts';
import type { TalkRow } from '../studio-talks.ts';
import type { Departments } from './departments.ts';
import type { Places } from './places.ts';
import { plainly } from '../chat.ts';
import type { Spoken } from '../../../../core/formats/talk.ts';
import { firstLine, roomKey, roomOf, stretches } from './rooms.ts';
import { cap, halves, partsLine, short, voices } from './words-of-row.ts';
import { groupBy } from './group.ts';

export interface Room { path: string; title: string; said: Spoken[] }
export interface HistoryFacts {
  /** as the film keeps them, cards of options folded */
  entries: Entry[];
  hearts: Heart[];
  steps: Step[];
  talks: TalkRow[];
  rooms: Room[];
  /** what may be called a picture, a film or a sound of its day */
  files: Shot[];
  /** one of the tries on the way to a work */
  isTry: (path: string) => boolean;
  shot: (path: string) => Shot | undefined;
  /** the pictures a message of a room names */
  named: (room: Room, message: Spoken) => Named[];
  /** what a verdict is about, in the crew's word for it */
  about: (e: Entry) => string | undefined;
  places: Places;
  depts: Departments;
}

const MINUTE = 60_000;
/** So many small pictures stand in a row; the rest is a number. */
const SEEN = 4;
/** What was said or loved within so many minutes of the last goes with it. */
const BREATH = 10 * MINUTE;
const HOUR = 60 * MINUTE;
const BEST: Grade[] = ['loved', 'liked', 'mixed', 'refused'];
const isGood = (g?: Grade): g is 'loved' | 'liked' => g === 'loved' || g === 'liked';

const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T')) || 0;
const unique = <T>(all: T[]): T[] => [...new Set(all)];
const once = (files: Shot[]): Shot[] => files.filter((f, i) => files.findIndex((o) => o.path === f.path) === i);
const some = (files: Shot[]) => { const all = once(files); return { files: all.slice(0, SEEN), ...(all.length > SEEN ? { of: all.length } : {}) }; };

interface RoomPart { row: HistoryRow; said: Spoken[] }
/** Each message is looked through for its pictures, and every row of a day asks: once for each gathering. */
const parts = new WeakMap<Room, { of: HistoryFacts; rows: RoomPart[] }>();
/** The rows of one room, with what was said in each. */
export function roomRows(f: HistoryFacts, room: Room): RoomPart[] {
  const have = parts.get(room);
  if (have?.of === f) return have.rows;
  const rows = partsOf(f, room);
  parts.set(room, { of: f, rows });
  return rows;
}
function partsOf(f: HistoryFacts, room: Room): RoomPart[] {
  const places = f.places.ofPath(room.path);
  return stretches(room.said).map((said) => ({
    said,
    row: {
      key: roomKey(room.path, said), ts: said[0].ts, end: said[said.length - 1].ts, what: 'room', who: voices(said.map((s) => s.who)),
      name: room.title, words: plainly(firstLine(said, f.depts.voices)), count: said.length,
      ...some(said.flatMap((s) => f.named(room, s).flatMap((n) => (n.shot && !n.later ? [n.shot] : [])))),
      places, depts: f.depts.ofVoices(unique(said.map((s) => s.who))),
    },
  }));
}

/** Talks of one order that went to several makers at once lie in one group. */
export function orders(talks: TalkRow[]): TalkRow[][] {
  const out: TalkRow[][] = [];
  for (const t of [...talks].sort((a, b) => a.start.localeCompare(b.start))) {
    const shared = halves(t.title).shared;
    const mate = shared && out.findLast((g) => halves(g[0].title).shared === shared && at(t.start) - at(g[g.length - 1].start) < BREATH && dayOf(at(t.start)) === dayOf(at(g[0].start)));
    if (mate) mate.push(t); else out.push([t]);
  }
  return out;
}

export function orderRow(f: Pick<HistoryFacts, 'places' | 'depts'>, group: TalkRow[]): HistoryRow {
  const [first] = group;
  const many = group.length > 1;
  return {
    key: `${many ? 'orders' : 'order'}:${first.page}`, ts: at(first.start), end: Math.max(...group.map((t) => at(t.last))), what: 'order', who: 'Director',
    name: cap(many ? halves(first.title).shared! : first.title), ...(many ? { words: partsLine(group.map((t) => halves(t.title).own)), count: group.length } : {}),
    files: [], places: f.places.ofAny(group.flatMap((t) => t.works.map(long))), depts: f.depts.inOrder(group.flatMap(f.depts.ofTalk)),
  };
}

const fileOf = (e: Entry) => e.file ?? e.note?.file ?? e.note?.files?.[0];
/** "matter" and "light" are departments; the rest of what a verdict is about is none. */
const deptsOf = (f: HistoryFacts, e: Entry): string[] => f.depts.ofVoices([f.about(e) ?? ''].filter((w) => /^[a-z]+$/.test(w)));
const placesOf = (f: HistoryFacts, e: Entry): string[] => {
  const file = fileOf(e);
  const lies = file ? f.places.ofPath(file) : [];
  return lies.length ? lies : f.places.ofLinks(e.links);
};

/** Only the day is known: it stands by the hour its picture was made, where that was the same day, and says no hour. */
function whenSaid(f: HistoryFacts, e: Entry): { ts: number; hourless?: true } {
  if (/\d\d:\d\d$/.test(e.when)) return { ts: e.ts };
  const made = fileOf(e) && f.shot(fileOf(e)!)?.mtime;
  const day = e.when.slice(0, 10);
  return { ts: made && dayOf(made) === day ? made : startOf(day), hourless: true };
}

/** What a remark of theirs shows: the copy they drew on, else the file itself. */
const judgedIn = (f: HistoryFacts, e: Entry): Shot[] => [e.note?.marked, fileOf(e)].flatMap((p) => (p && f.shot(p)) || []).slice(0, 1);

/** Remarks on one work, one after the other, are one row; the verdict among them gives it its words. */
function saidRows(f: HistoryFacts): HistoryRow[] {
  const said = f.entries.filter((e) => e.kind === 'patron' && saidSomething(e) && /^\d{4}-\d\d-\d\d/.test(e.when))
    .map((e) => ({ e, ...whenSaid(f, e) })).sort((a, b) => a.ts - b.ts);
  const groups: (typeof said)[] = [];
  for (const s of said) {
    const file = fileOf(s.e);
    const mate = file && !s.hourless && groups.findLast((g) => { const l = g[g.length - 1]; return fileOf(l.e) === file && !l.hourless && s.ts - l.ts < BREATH && dayOf(l.ts) === dayOf(s.ts); });
    if (mate) mate.push(s); else groups.push([s]);
  }
  return groups.map((g) => {
    const graded = g.filter((s) => s.e.grade).sort((a, b) => BEST.indexOf(a.e.grade!) - BEST.indexOf(b.e.grade!))[0]?.e;
    const voice = [graded, ...g.map((s) => s.e)].find((e) => e?.body);
    const names = g.map((s) => plainTitle(s.e.title)).find(Boolean);
    return {
      key: saidKey(g[0].e.id), ts: g[0].ts, ...(g[0].hourless ? { hourless: true as const } : { end: g[g.length - 1].ts }), what: 'said' as const, who: 'You',
      ...(names ? { name: names } : {}), ...(voice ? { words: short(splitSaid(voice.body).said || voice.body) } : {}), ...(graded ? { grade: graded.grade } : {}),
      ...some(g.flatMap(({ e }) => judgedIn(f, e))),
      ...(g.length > 1 ? { count: g.length } : {}), places: g.map((s) => placesOf(f, s.e)).find((p) => p.length) ?? [], depts: f.depts.inOrder(g.flatMap((s) => deptsOf(f, s.e))),
      entries: g.map((s) => s.e.id),
    };
  });
}

/** What was sent to them in one go is one row. */
function shownRows(f: HistoryFacts): HistoryRow[] {
  const groups = groupBy(f.entries.filter((e) => e.kind === 'shown' && e.ts > 0), (e) => `${e.ts}|${e.links.join()}`);
  return [...groups.values()].map((g) => ({
    key: g[0].id, ts: g[0].ts, what: 'shown', who: 'Director', words: short(g[0].body), ...some(g.flatMap((e) => (e.file && f.shot(e.file)) || [])),
    places: g.map((e) => placesOf(f, e)).find((p) => p.length) ?? [], depts: [], entries: g.map((e) => e.id),
  }));
}

const heartPlace = (f: HistoryFacts, h: Heart): string => f.places.ofPath(h.file).at(-1) ?? '';

/** A heart given with no word to it; those given in one breath to one shot stand together. Hearts at midnight were set down from the verdicts; those with a verdict stand there. */
function heartGroups(f: HistoryFacts): { hearts: Heart[]; files: Shot[] }[] {
  const judged = f.entries.filter((e) => e.kind === 'patron' && isGood(e.grade) && e.file);
  const alone = f.hearts.filter((h) => !judged.some((e) => e.file === h.file && (h.at.endsWith('00:00') || e.when.slice(0, 10) === h.at.slice(0, 10)))).sort((a, b) => a.at.localeCompare(b.at));
  const groups: Heart[][] = [];
  for (const h of alone) {
    const g = groups.findLast((x) => heartPlace(f, x[0]) === heartPlace(f, h));
    if (g && at(h.at) - at(g[g.length - 1].at) < BREATH && h.at.slice(0, 10) === g[0].at.slice(0, 10)) g.push(h); else groups.push([h]);
  }
  return groups.map((hearts) => ({ hearts, files: hearts.flatMap((h) => f.shot(h.same || !h.copy ? h.file : h.copy) ?? f.shot(h.copy ?? '') ?? []) })).filter((g) => g.files.length);
}
const heartRows = (f: HistoryFacts): HistoryRow[] => heartGroups(f).map(({ hearts: g, files }) => (
  { key: `heart:${g[0].at.slice(11)}`, ts: at(g[0].at), ...(g[0].at.endsWith('00:00') ? { hourless: true as const } : {}), what: 'heart', who: 'You', grade: 'loved',
    ...some(files), places: f.places.ofPath(g[0].file), depts: [] }));

const stepFiles = (f: HistoryFacts, s: Step): Shot[] => s.files.flatMap((p) => f.shot(p) ?? []);
const stepRows = (f: HistoryFacts): HistoryRow[] => f.steps.map((s) => {
  const lies = f.places.ofAny(s.files);
  return { key: s.key, ts: s.ts, what: 'step', who: cap(s.who.replace(/-/g, ' ')), words: s.words, ...some(stepFiles(f, s)),
    places: lies.length ? lies : f.places.ofEffort(s.effort), depts: f.depts.ofVoices([s.who]) };
});

/** "camera-the-rope-1.png": in the folder of a room, a department puts its name before its pictures. */
export const makerIn = (f: Pick<HistoryFacts, 'rooms' | 'depts'>, path: string): string[] => {
  const cut = path.lastIndexOf('/');
  const folder = areaPart(path.slice(0, cut));
  return f.rooms.some((r) => roomOf(r.path) === folder) ? f.depts.ofVoices([path.slice(cut + 1).split(/[-_.]/)[0]]) : [];
};

/**
 * What came to one place within the hour is one group, wherever it lies and whoever spoke of it in a room; only what
 * went to the patron, or a step tells of, has a row of its own. The works come first, the newest before the older; the tries after them.
 */
function madeGroups(f: HistoryFacts): { place: string; since: number; files: Shot[] }[] {
  const told = new Set(toldFiles(f));
  const at = (s: Shot) => { const p = f.places.ofPath(s.path); return p[p.length - 1] ?? s.path.slice(0, s.path.lastIndexOf('/')); };
  const open = new Map<string, Shot[]>();
  const groups: { place: string; files: Shot[] }[] = [];
  for (const s of f.files.filter((x) => !told.has(x.path)).sort((a, b) => a.mtime - b.mtime)) {
    const place = at(s);
    const g = open.get(place);
    if (g && s.mtime - g[0].mtime < HOUR && dayOf(s.mtime) === dayOf(g[0].mtime)) { g.push(s); continue; }
    const files = [s];
    open.set(place, files);
    groups.push({ place, files });
  }
  return groups.map(({ place, files }) => ({ place, since: files[0].mtime, files: [...files].sort((a, b) => +f.isTry(a.path) - +f.isTry(b.path) || b.mtime - a.mtime) }));
}
const madeKey = (g: { place: string; since: number }) => `made:${g.place}@${hourOf(g.since)}`;

/** The row stands by its newest picture, so that what has just come is at the newest end. */
const madeRows = (f: HistoryFacts): HistoryRow[] => madeGroups(f).map((g) => ({
  key: madeKey(g), ts: Math.max(...g.files.map((s) => s.mtime)), since: g.since, what: 'made', who: '',
  ...some(g.files), count: g.files.length, places: f.places.ofPath(g.files[0].path), depts: f.depts.inOrder(g.files.flatMap((s) => makerIn(f, s.path))),
}));

/** A row carries some of its pictures; these are all of them. */
export function filesOf(f: HistoryFacts, row: HistoryRow): Shot[] {
  if (row.what === 'made') return madeGroups(f).find((g) => g.since === row.since && row.key.startsWith(madeKey(g)))?.files ?? row.files;
  if (row.what === 'heart') return heartGroups(f).find((g) => at(g.hearts[0].at) === row.ts && heartPlace(f, g.hearts[0]) === (row.places.at(-1) ?? '') && row.key.startsWith(`heart:${g.hearts[0].at.slice(11)}`))?.files ?? row.files;
  if (row.what === 'step') return once(f.steps.filter((s) => s.ts === row.ts && row.key.startsWith(s.key)).flatMap((s) => stepFiles(f, s)));
  const said = f.entries.filter((e) => row.entries?.includes(e.id));
  return once(said.flatMap((e) => (row.what === 'said' ? judgedIn(f, e) : (e.file && f.shot(e.file)) || [])));
}

/** Two rows of one name on one day: the second says so. */
function ownNames(rows: HistoryRow[]): HistoryRow[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const name = `${dayOf(r.ts)}|${r.key}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n > 1 ? { ...r, key: `${r.key}~${n}` } : r;
  });
}

export function rowsOf(f: HistoryFacts): HistoryRow[] {
  const rooms = f.rooms.flatMap((room) => roomRows(f, room).map((r) => r.row));
  const own = [...rooms, ...orders(f.talks).map((g) => orderRow(f, g)), ...saidRows(f), ...shownRows(f), ...heartRows(f), ...stepRows(f)];
  return ownNames([...own, ...madeRows(f)].filter((r) => r.ts > 0).sort((a, b) => a.ts - b.ts));
}

/** What was judged, loved, sent to them or named by a step. */
export const toldFiles = (f: Pick<HistoryFacts, 'entries' | 'hearts' | 'steps'>): string[] =>
  [...f.entries.flatMap((e) => [e.file, e.note?.file, ...(e.note?.files ?? [])]), ...f.hearts.map((h) => h.file), ...f.steps.flatMap((s) => s.files)].flatMap((p) => p ?? []);

/** The works they loved and liked that day, loved ones first, each once. */
export function worksOf(rows: HistoryRow[]): Work[] {
  const good = rows.filter((r) => isGood(r.grade)).sort((a, b) => BEST.indexOf(a.grade!) - BEST.indexOf(b.grade!));
  const out: Work[] = [];
  for (const r of good) for (const file of r.what === 'heart' ? r.files : r.files.slice(-1)) {
    if (!out.some((w) => w.file.path === file.path)) out.push({ file, ...(r.name ? { name: r.name } : {}), grade: r.grade!, row: r.key });
  }
  return out;
}
