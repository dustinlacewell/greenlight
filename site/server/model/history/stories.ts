/** The stories of a day: its rows gathered by the shot they are about, each as the way its pictures went. Pure. */
import { saidKey, type Answer, type Beat, type HistoryPlace, type HistoryRow, type HistoryStories, type Story } from '../../../shared/history.ts';
import { saidSomething } from '../../../shared/marked.ts';
import { splitSaid } from '../../../shared/said.ts';
import type { Entry } from '../../../shared/types.ts';
import { plainly } from '../chat.ts';
import type { History } from './answers.ts';
import { daysOf } from './answers.ts';
import { groupBy } from './group.ts';
import { sentence, withoutNames } from './rooms.ts';
import { filesOf, roomRows, type HistoryFacts } from './rows.ts';
import { cap, short } from './words-of-row.ts';

/** "The first boat" and "First boat" are one. */
const same = (name = '') => name.toLowerCase().replace(/^the /, '');
interface Group { places: Set<string>; scene: string; rows: HistoryRow[] }
const last = <T>(all: T[]): T | undefined => all[all.length - 1];
const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** Rows of one shot: also those of its later rounds, of another folder that has the same name, and of its scene where nothing else of it was worked on. */
export function groupsOf(rows: HistoryRow[], placeOf: (id: string) => HistoryPlace | undefined): Group[] {
  const byPlace = groupBy(rows.filter((r) => r.places.length), (r) => last(r.places)!);
  const groups: Group[] = [];
  const bare: Group[] = [];
  for (const [id, own] of byPlace) {
    const place = placeOf(id);
    if (!place?.scene) { bare.push({ places: new Set([id]), scene: id, rows: own }); continue; }
    const mates = groups.filter((g) => g.scene === place.scene && [...g.places].some((p) => p.startsWith(`${id}/`) || id.startsWith(`${p}/`) || same(placeOf(p)?.name) === same(place.name)));
    const into: Group = { places: new Set([id, ...mates.flatMap((g) => [...g.places])]), scene: place.scene, rows: [...own, ...mates.flatMap((g) => g.rows)] };
    for (const g of mates) groups.splice(groups.indexOf(g), 1);
    groups.push(into);
  }
  for (const b of bare) {
    const inside = groups.filter((g) => g.scene === b.scene);
    if (inside.length === 1) { inside[0].rows.push(...b.rows); inside[0].places.add(b.scene); } else groups.push(b);
  }
  return groups.map((g) => ({ ...g, rows: [...g.rows].sort((a, b) => a.ts - b.ts) }));
}

/** The shot most of the talk, the showings and the words were about; of two alike the later. */
function leadOf(g: Group, isShot: (id: string) => boolean): string {
  const told = groupBy(g.rows.filter((r) => isShot(last(r.places)!)), (r) => last(r.places)!);
  const much = (rows: HistoryRow[]) => rows.reduce((n, r) => n + (r.what === 'made' ? 0.1 : 1), 0);
  return [...told].reduce<[string, number]>((a, [id, rows]) => (much(rows) >= a[1] ? [id, much(rows)] : a), [g.scene, 0])[0];
}

const fileOf = (e: Entry) => e.file ?? e.note?.file ?? e.note?.files?.[0];
const wordsOf = (e: Entry) => { const s = short(splitSaid(e.body).said || e.body); return s ? { words: s } : {}; };
/** Their own words stand whole: a page may clamp them, but never drops a sentence. */
const wholeOf = (e: Entry) => { const s = (splitSaid(e.body).said || e.body).trim(); return s ? { words: s } : {}; };

/** What a message says of its picture, the names of files left out. */
const FILES = /[`"“]?[\w./\\-]*\w\.(?:png|jpe?g|webp|mp4|webm|mov|wav|mp3|flac|py|cuh?|md|json|npz)\b[`"”]?[:,;]?/gi;
const HOLE = '\u0001';
const NUMBERS = /(?<!\w)[-+]?[\d.,]*\d/g;
export const saysOf = (text: string, voices: Set<string>): string | undefined => {
  const all = withoutNames(plainly(text), voices).replace(/\([^()]*\.(?:png|mp4|py|cuh?)[^()]*\)/g, '').replace(FILES, HOLE).replace(new RegExp(`^[\\s:,;.()${HOLE}-]+`), '');
  // The first sentence made of words: a row of measurements is for the colleagues, and one with a hole where a file stood reads badly.
  const starts = [0, ...[...all.matchAll(/[.!?]\s+(?=[A-Z"“])/g)].map((m) => m.index + m[0].length)].slice(0, 8);
  const some = starts.map((at) => sentence(all.slice(at), 200)).filter((s) => s.split(' ').length > 4 && (s.match(NUMBERS)?.length ?? 0) < 4);
  const said = some.find((s) => !s.includes(HOLE)) ?? some[0]?.replaceAll(HOLE, '').replace(/[\s:,;]+(?=[.!?]|\s*$)/g, '').replace(/\s+/g, ' ').trim();
  return said && cap(said.replace(/^(?:Director|All|Everybody)[,:.] /i, ''));
};

function beatsOf(f: HistoryFacts, rows: HistoryRow[]): Beat[] {
  const out: Beat[] = [];
  const seen = (path: string) => out.findLast((b) => b.file && nameOf(b.file.path) === nameOf(path));
  const add = (b: Omit<Beat, 'answers'>) => {
    const have = b.file && seen(b.file.path);
    if (!have) out.push({ ...b, answers: [] });
    // Of what was shown to them the words they were told count.
    else if (b.sent && !have.sent) Object.assign(have, b);
    else if (!have.words && b.words) Object.assign(have, { words: b.words, who: b.who });
  };
  const entry = new Map(f.entries.map((e) => [e.id, e]));
  for (const row of rows) {
    const base = { ts: row.ts, row: row.key, ...(row.hourless ? { hourless: true as const } : {}) };
    if (row.what === 'shown') {
      for (const e of (row.entries ?? []).flatMap((id) => entry.get(id) ?? [])) {
        const file = e.file && f.shot(e.file);
        if (file) add({ ...base, who: 'Director', sent: true, file, ...wordsOf(e) });
      }
    } else if (row.what === 'step') {
      const files = filesOf(f, row);
      files.forEach((file, i) => add({ ...base, who: row.who, file, ...(i === 0 && row.words ? { words: row.words } : {}) }));
    } else if (row.what === 'said') {
      for (const e of (row.entries ?? []).flatMap((id) => entry.get(id) ?? [])) {
        if (!saidSomething(e)) continue;
        const answer: Answer = { ts: row.hourless ? row.ts : e.ts, row: saidKey(e.id), ...wholeOf(e), ...(e.grade ? { grade: e.grade } : {}) };
        const path = fileOf(e);
        const to = path && seen(path);
        const file = path ? f.shot(path) : undefined;
        if (to) to.answers.push(answer);
        else out.push({ ...base, who: 'You', ...(file ? { file } : {}), answers: [answer] });
      }
    } else if (row.what === 'heart') {
      for (const file of filesOf(f, row)) { const to = seen(file.path); if (to) { if (!to.answers.some((a) => a.grade === 'loved')) to.answers.push({ ts: row.ts, row: row.key, grade: 'loved' }); } else out.push({ ...base, who: 'You', file, answers: [{ ts: row.ts, row: row.key, grade: 'loved' }] }); }
    } else if (row.what === 'room') {
      const room = f.rooms.find((r) => roomRows(f, r).some((p) => p.row.key === row.key && p.row.ts === row.ts));
      const said = room ? roomRows(f, room).find((p) => p.row.key === row.key && p.row.ts === row.ts)!.said : [];
      said.forEach((s, message) => {
        const files = f.named(room!, s).flatMap((n) => (n.shot && !n.later ? [n.shot] : []));
        const words = files.length ? saysOf(s.text, f.depts.voices) : undefined;
        // A message that names many pictures speaks of the first.
        files.slice(0, 1).forEach((file) => add({ ts: s.ts, row: row.key, message, who: cap(s.who.replace(/-?\d+$/, '')), file, ...(words ? { words } : {}) }));
      });
    }
  }
  if (!out.some((b) => b.file)) for (const row of rows.filter((r) => r.what === 'made')) for (const file of row.files) add({ ts: file.mtime, row: row.key, who: '', file });
  return out.sort((a, b) => a.ts - b.ts);
}

/** Their word on it before this day's first step, unless all was well. */
function askedOf(f: HistoryFacts, h: History, day: string, places: Set<string>): Story['asked'] {
  for (const d of daysOf(h).filter((x) => x < day).slice(0, 3)) {
    const row = h.days.get(d)?.findLast((r) => r.what === 'said' && r.words && places.has(last(r.places) ?? ''));
    if (row) return row.grade === 'loved' ? undefined : { day: d, words: row.words!, row: row.key };
  }
}

/** What the patron saw and said weighs most, then how much of it there is to see. */
export const weight = (s: Pick<Story, 'beats'>): number =>
  s.beats.reduce((n, b) => n + (b.sent ? 3 : 0) + b.answers.length * 3 + (b.answers.some((a) => a.grade === 'loved') ? 4 : 0), 0) + Math.min(12, s.beats.filter((b) => b.file).length) * 0.5;

export function storiesOf(f: HistoryFacts, h: History, day: string): HistoryStories {
  const rows = h.days.get(day) ?? [];
  const placeOf = (id: string) => f.places.named([id])[0];
  const besides: HistoryStories['besides'] = [];
  const stories: Story[] = [];
  for (const g of groupsOf(rows, placeOf)) {
    const lead = placeOf(leadOf(g, (id) => !!placeOf(id)?.scene))!;
    const beats = beatsOf(f, g.rows);
    if (!beats.some((b) => b.file && b.file.kind !== 'audio')) {
      const row = g.rows.findLast((r) => r.words || r.name) ?? g.rows[0];
      besides.push({ name: lead.name, ...(lead.to ? { page: lead.to } : {}), ...(row.what === 'step' && row.words ? { words: row.words } : row.name ? { words: row.name } : {}), row: row.key });
      continue;
    }
    const scene = lead.scene ? placeOf(lead.scene)?.name : undefined;
    const asked = askedOf(f, h, day, g.places);
    stories.push({
      id: lead.id, name: lead.name, ...(scene ? { scene } : {}), ...(lead.to ? { page: lead.to } : {}), places: [...g.places], depts: f.depts.inOrder(g.rows.flatMap((r) => r.depts)),
      from: beats[0].ts, till: Math.max(...g.rows.map((r) => r.ts)), ...(asked ? { asked } : {}), beats,
      media: (h.media.get(day) ?? []).filter((s) => g.places.has(last(s.places) ?? '')).length,
      talks: g.rows.filter((r) => r.what === 'room').map((r) => ({ row: r.key, ts: r.ts, who: r.who, count: r.count ?? 0 })),
    });
  }
  const all = daysOf(h);
  return { day, stories: stories.sort((a, b) => weight(b) - weight(a) || b.till - a.till), besides, depts: f.depts.all, earlier: all.find((d) => d < day), later: all.findLast((d) => d > day) };
}
