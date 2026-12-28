/** What the pages of History are told, from the rows and the files. Pure. */
import { DIR } from '../../../shared/folders.ts';
import { dayOf, type DayLine, type DayShot, type HistoryDay, type HistoryMedia, type HistoryRow } from '../../../shared/history.ts';
import type { Shot } from '../../../shared/effort.ts';
import { byDay } from './media.ts';
import { makerIn, worksOf, type HistoryFacts } from './rows.ts';
import { groupBy } from './group.ts';

export interface History { days: Map<string, HistoryRow[]>; media: Map<string, DayShot[]> }

const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);
/** Where a file belongs: where it lies, and in there the room that spoke of it. */
function placer(f: HistoryFacts): (path: string) => string[] {
  const rooms = new Map<string, string[]>();
  for (const room of f.rooms) for (const s of room.said) for (const n of f.named(room, s)) rooms.set(base(n.name), f.places.ofPath(room.path));
  return (path) => {
    const [lies, room] = [f.places.ofPath(path), rooms.get(base(path)) ?? []];
    return lies.every((id, i) => room[i] === id) ? room : lies;
  };
}

/** A day's pictures: what was made that day, and what was sent to them or judged that day, by its hour there. */
export function historyOf(f: HistoryFacts, rows: HistoryRow[]): History {
  const days = groupBy(rows, (r) => dayOf(r.ts));
  const placeOf = placer(f);
  const told = (s: Shot, row?: HistoryRow): DayShot => ({
    ...s, ...(row ? { at: row.ts, ...(row.hourless ? { hourless: true as const } : {}) } : {}), places: placeOf(s.path), depts: makerIn(f, s.path), ...(!row && f.isTry(s.path) ? { try: true as const } : {}),
  });
  const media = new Map([...byDay(f.files)].map(([day, some]) => [day, some.map((s) => told(s))]));
  for (const [day, some] of days) {
    const have = media.get(day) ?? [];
    const known = new Set(have.map((s) => s.path));
    for (const r of some) for (const s of ['said', 'shown', 'heart', 'step'].includes(r.what) ? r.files : []) {
      if (known.has(s.path) || s.path.startsWith(`${DIR.vision}/marks/`)) continue;
      known.add(s.path);
      have.push(told(s, r));
    }
    if (have.length) media.set(day, have.sort((a, b) => (a.at ?? a.mtime) - (b.at ?? b.mtime)));
  }
  return { days, media };
}

const FACES = 3;
const seen = (s: Shot) => s.kind !== 'audio';
/** The pictures a day is known by: what they loved, then what was shown to them, then the newest of the rest. */
function facesOf(rows: HistoryRow[], media: DayShot[]): Shot[] {
  const from = [worksOf(rows).map((w) => w.file), rows.filter((r) => r.what === 'shown').flatMap((r) => r.files).reverse(), [...media].filter((s) => !s.try).reverse()].flat().filter(seen);
  return from.filter((s, i) => from.findIndex((o) => o.path === s.path) === i).slice(0, FACES).map(({ path, mtime, kind }) => ({ path, mtime, kind }));
}

export const daysOf = (h: History): string[] => [...new Set([...h.days.keys(), ...h.media.keys()])].sort().reverse();

export function dayLines(h: History): DayLine[] {
  return daysOf(h).map((day) => {
    const [rows, media] = [h.days.get(day) ?? [], h.media.get(day) ?? []];
    return {
      day, talks: rows.filter((r) => r.what === 'room').length + rows.reduce((n, r) => n + (r.what === 'order' ? r.count ?? 1 : 0), 0), media: media.filter((s) => !s.try).length,
      words: rows.reduce((n, r) => n + (r.entries && r.what === 'said' ? r.entries.length : 0), 0), faces: facesOf(rows, media),
      loved: worksOf(rows).filter((w) => w.grade === 'loved').slice(0, 3).map((w) => ({ path: w.file.path, ...(w.name ? { name: w.name } : {}) })),
    };
  });
}

/** A place that others lie in goes along with them, so that the menu can put them under it. */
const withScenes = (f: HistoryFacts, ids: string[]) => f.places.named(ids);

export function dayAnswer(f: HistoryFacts, h: History, day: string): HistoryDay {
  const rows = h.days.get(day) ?? [];
  const all = daysOf(h);
  const works = worksOf(rows);
  return {
    day, rows, works, places: withScenes(f, rows.flatMap((r) => r.places)), depts: f.depts.all.filter((d) => rows.some((r) => r.depts.includes(d.id))),
    media: h.media.get(day)?.length ?? 0, earlier: all.find((d) => d < day), later: all.findLast((d) => d > day),
  };
}

export const mediaAnswer = (f: HistoryFacts, h: History, day: string): HistoryMedia => {
  const media = h.media.get(day) ?? [];
  return { day, media: [...media].reverse(), places: withScenes(f, media.flatMap((s) => s.places)), depts: f.depts.all.filter((d) => media.some((s) => s.depts?.includes(d.id))) };
};
