/** The conversation around one file, from the rooms: what speaks of it, else what was said while it was made. Pure. */
import { areaPart } from '../../../shared/folders.ts';
import type { Around } from '../../../shared/history.ts';
import { plainPlace } from '../studio-words.ts';
import type { Spoken } from '../../../../core/formats/talk.ts';
import { roomOf, stretches } from './rooms.ts';
import type { HistoryFacts, Room } from './rows.ts';
import { namesOf, plainVoice, speaking, type Names } from './speaks.ts';
import { cap } from './words-of-row.ts';

export interface Found { room: Room; said: Spoken; part?: string; why?: 'brought' | 'newer' }

const MINUTE = 60_000;
/** A short name means this file from a little before it was there until a day and a half after. */
const BEFORE = 30 * MINUTE;
const AFTER = 36 * 60 * MINUTE;
const BESIDE = 15 * MINUTE;

const under = (a: string, b: string) => a === b || a.startsWith(`${b}/`);
const folderOf = (path: string) => areaPart(path.slice(0, path.lastIndexOf('/')));

/** The rooms of the shot the file belongs to. */
export function roomsNear(f: Pick<HistoryFacts, 'rooms' | 'places'>, path: string): Room[] {
  const folder = folderOf(path);
  const own = f.places.ofPath(path).at(-1);
  return f.rooms.filter((r) => under(folder, roomOf(r.path)) || under(roomOf(r.path), folder) || (!!own && f.places.ofPath(r.path).at(-1) === own));
}

export function voicesOf(f: Pick<HistoryFacts, 'rooms' | 'depts'>): Set<string> {
  return new Set([...f.depts.voices, ...f.rooms.flatMap((r) => r.said.map((s) => plainVoice(s.who)))]);
}

/** Every message that speaks of the file, in their order. */
function mentions(f: HistoryFacts, names: Names, path: string, made: number): Found[] {
  const near = new Set(roomsNear(f, path));
  return f.rooms.filter((r) => near.has(r) || names.telling).flatMap((room) => room.said.flatMap((said) => {
    const short = near.has(room) && said.ts > made - BEFORE && said.ts < made + AFTER;
    const some = speaking(names, said.text, short);
    if (!some.length) return [];
    const part = some.join('\n\n');
    return [{ room, said, ...(part.length < said.text.length - 8 ? { part } : {}) }];
  })).sort((a, b) => a.said.ts - b.said.ts);
}

/** The next of the same maker under the same words with a higher number, in the same folder. */
export function newerThan(path: string, files: { path: string }[]): string | undefined {
  const cut = (p: string) => {
    const m = /^(.*\/)([^/]*?)-(\d+)(\.\w+)$/.exec(p);
    return m && { like: `${m[1]}${m[2]}`, kind: m[4], n: +m[3] };
  };
  const mine = cut(path);
  if (!mine) return;
  return files.flatMap((f) => { const o = cut(f.path); return o && o.like === mine.like && o.kind === mine.kind && o.n > mine.n ? [{ path: f.path, n: o.n }] : []; })
    .sort((a, b) => a.n - b.n)[0]?.path;
}

/** The message that brought it is the maker's first word of it; without one, the first word of it at all. */
export function aboutFile(f: HistoryFacts, path: string, made: number): Found[] {
  const voices = voicesOf(f);
  const names = namesOf(path, voices);
  const all = mentions(f, names, path, made);
  if (!all.length) return all;
  const brought = all.find((x) => names.maker && plainVoice(x.said.who) === names.maker) ?? all[0];
  const newer = newerThan(path, f.files);
  const replaced = newer ? mentions(f, namesOf(newer, voices), newer, f.shot(newer)?.mtime ?? made)[0] : undefined;
  const out = all.map((x): Found => (x === brought ? { ...x, why: 'brought' } : x));
  if (!replaced || out.some((x) => x.said === replaced.said)) return out;
  return [...out, { ...replaced, why: 'newer' as const }].sort((a, b) => a.said.ts - b.said.ts);
}

/** What the file's room said while it was made: the stretch of that time, if there is one. */
export function meanwhile(f: HistoryFacts, path: string, made: number): { room: Room; some: Spoken[] } | undefined {
  const gap = (some: Spoken[]) => Math.max(0, some[0].ts - made, made - some[some.length - 1].ts);
  return roomsNear(f, path).flatMap((room) => stretches(room.said).map((some) => ({ room, some })))
    .filter((x) => gap(x.some) <= BESIDE).sort((a, b) => gap(a.some) - gap(b.some))[0];
}

/** By whom and for what: the name of the file says it first, else who brought it. */
export function headOf(f: HistoryFacts, path: string, brought?: Found): Pick<Around, 'who' | 'dept' | 'place'> {
  // A copy lies in no place; the room that brought it does.
  const lies = f.places.ofPath(path);
  const at = f.places.named(lies.length ? lies : brought ? f.places.ofPath(brought.room.path) : []).at(-1);
  const place = at ? { name: at.name, ...(at.to ? { to: at.to } : {}) } : brought && { name: plainPlace(brought.room.path) };
  const { maker } = namesOf(path, voicesOf(f));
  const step = f.steps.find((s) => s.files.includes(path));
  const voice = [maker?.replace(/\d+$/, ''), brought?.said.who, step?.who].find((w) => w && f.depts.ofWho(w).length);
  const id = voice ? f.depts.ofWho(voice)[0] : undefined;
  const who = id ? f.depts.nameOf(id) : brought ? cap(brought.said.who) : undefined;
  return { ...(who ? { who } : {}), ...(id ? { dept: { id, name: f.depts.nameOf(id) } } : {}), ...(place ? { place } : {}) };
}
