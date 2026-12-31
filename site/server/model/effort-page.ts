/** An effort from the facts: its line in the list, all that happened in it, its pictures, its talks. Pure: facts in, page out. */
import { DIR } from '../../shared/folders.ts';
import type { EffortRow, Hand, Line, Shot } from '../../shared/effort.ts';
import { saidSomething } from '../../shared/marked.ts';
import type { BoardRow, Entry } from '../../shared/types.ts';
import { untilOf, type RawEffort, type Step } from '../read/efforts.ts';
import { joiner, type Thing } from './effort-join.ts';
import { isEarlier } from './effort-media.ts';
import { said, talksFor } from './right-now-words.ts';
import type { TalkRow } from './studio-talks.ts';
import { recordOf } from '../../../core/production.ts';

export interface Facts {
  now: number;
  efforts: RawEffort[];
  steps: Step[];
  entries: Entry[];
  board: BoardRow[];
  talks: TalkRow[];
  /** the shots of the film, each with where it lies */
  things: Thing[];
  /** everything that can be looked at, newest first */
  files: Shot[];
  /** a file by its path, wherever it lies */
  shot: (path: string) => Shot | undefined;
  /** the departments of a job */
  deptsOf?: (job: string) => string[];
  /** what waits for the patron, and what each of it is about */
  waits?: Waits[];
}
export interface Waits { key: string; files: string[]; thing?: string }

/** `all`: every line there is, newest first. The rest by effort. */
export interface Told { all: Line[]; rows: EffortRow[]; media: Map<string, Shot[]>; talks: Map<string, TalkRow[]> }

const WINDOW = 10 * 60_000;
/** A file as young as this may still be written. */
const WET = 8_000;
/** So many small pictures go along with a find; the rest is a number. */
const SEEN = 6;

const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T')) || 0;
const newest = <T extends { ts: number }>(all: T[]): T[] => all.sort((a, b) => b.ts - a.ts);
function by<T>(all: T[], key: (x: T) => string | undefined): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of all) { const k = key(x); if (k === undefined) continue; const have = out.get(k); if (have) have.push(x); else out.set(k, [x]); }
  return out;
}

/** What was sent in one go for them to choose from is one line. */
function shownLines(f: Facts, entries: Entry[], of: (e: Entry) => string | undefined): Line[] {
  const shown = entries.filter((e) => e.kind === 'shown');
  return [...by(shown, (e) => `${e.ts}|${e.links.join()}`).values()].map((some) => ({
    key: some[0].id, ts: some[0].ts, what: 'shown', who: 'Director', effort: some.map(of).find(Boolean),
    words: some[0].body, files: some.flatMap((e) => (e.file && f.shot(e.file)) || []), entry: some[0],
  }));
}

/** The frame they drew on comes before the film it was drawn on. */
const seenIn = (f: Facts, e: Entry): Shot[] => [e.note?.marked, e.file, e.note?.file].flatMap((p) => (p && f.shot(p)) || []).slice(0, 1);

/** Pictures nobody told of: what came into one folder within ten minutes is one line. */
export function finds(files: Shot[], told: Set<string>, of: (path: string) => string | undefined, now: number, who: (effort: string, ts: number) => string | undefined = () => undefined): Line[] {
  const out: Line[] = [];
  const folder = (p: string) => p.slice(0, p.lastIndexOf('/'));
  const fresh = files.filter((s) => !told.has(s.path) && now - s.mtime > WET && !isEarlier(s.path));
  for (const [dir, all] of by(fresh, (s) => folder(s.path))) {
    const effort = of(all[0].path);
    if (!effort) continue;
    let from = Infinity, group: Shot[] = [];
    const close = () => { if (group.length) out.push({ key: `found:${dir}:${from}`, ts: group[group.length - 1].mtime, what: 'found', who: who(effort, group[0].mtime), effort, files: group.slice(-SEEN).reverse(), of: group.length }); };
    for (const s of [...all].sort((a, b) => a.mtime - b.mtime)) {
      if (s.mtime - from > WINDOW || from === Infinity) { close(); [from, group] = [s.mtime, []]; }
      group.push(s);
    }
    close();
  }
  return out;
}

const called = (who: string) => said(who).replace(/^(a )?(.)/i, (_, _a, c) => c.toUpperCase());
/** Who made what landed in an effort at that time: the one maker the board then names for it. A row still open goes before one that is closed. Two at once: nobody can say. */
function makerOf(f: Facts, join: ReturnType<typeof joiner>): (effort: string, ts: number) => string | undefined {
  const rows = f.board.map((r) => ({ effort: join.ofHand(r), who: called(r.who), closed: r.closed, from: r.began, to: r.closed ? r.began + r.limit * 60_000 : Infinity }));
  return (effort, ts) => {
    const at = rows.filter((r) => r.effort === effort && r.from <= ts && ts <= r.to);
    const names = new Set((at.some((r) => !r.closed) ? at.filter((r) => !r.closed) : at).map((r) => r.who));
    return names.size === 1 ? [...names][0] : undefined;
  };
}

export function tell(f: Facts): Told {
  const join = joiner(f.efforts, f.things);
  const steps = f.steps.map((s): Line => ({ key: s.key, ts: s.ts, what: 'step', who: s.who, effort: s.effort, words: s.words, state: s.state, files: s.files.flatMap((p) => f.shot(p) ?? []) }));
  const shown = shownLines(f, f.entries, join.ofEntry);
  const own = f.entries.filter((e) => e.kind === 'patron' && saidSomething(e))
    .map((e): Line => ({ key: e.id, ts: e.ts, what: 'said', who: 'You', effort: join.ofEntry(e), files: seenIn(f, e), entry: e }));
  const told = new Set([...steps, ...shown].flatMap((l) => l.files.map((s) => s.path)));
  const all = newest([...steps, ...shown, ...own, ...finds(f.files, told, join.ofFile, f.now, makerOf(f, join))]);
  const lines = by(all, (l) => l.effort);
  const media = by(f.files, (s) => join.ofFile(s.path));
  for (const [id, some] of by([...steps, ...shown].flatMap((l) => l.files.map((s) => ({ s, id: l.effort }))), (x) => x.id)) {
    const have = media.get(id) ?? [];
    const more = some.map((x) => x.s).filter((s, i, a) => !have.some((h) => h.path === s.path) && a.findIndex((o) => o.path === s.path) === i);
    if (more.length) media.set(id, [...have, ...more].sort((a, b) => b.mtime - a.mtime));
  }
  const talks = by([...f.talks].sort((a, b) => b.last.localeCompare(a.last)), join.ofTalk);
  const hands = handsOf(f, join);
  const waits = by(f.waits ?? [], (w) => w.files.map(join.ofFile).find(Boolean) ?? (w.thing ? join.ofShots([w.thing]) : undefined));
  const rows = f.efforts.map((e): EffortRow => {
    const [mine, pics, spoken] = [lines.get(e.id) ?? [], media.get(e.id) ?? [], talks.get(e.id) ?? []];
    const voice = mine.find((l) => l.who && l.what !== 'found');
    const alone = e.shots.length === 1 && !f.efforts.some((o) => o !== e && o.shots.includes(e.shots[0]));
    return {
      id: e.id, name: e.name, state: e.state, now: e.now, until: untilOf(e.until, f.now), thing: alone ? e.shots[0] : undefined, shots: e.shots,
      at: Math.max(mine[0]?.ts ?? 0, at(spoken[0]?.last ?? '')) || undefined, face: pics.find((s) => s.kind !== 'audio'),
      hands: hands.get(e.id) ?? [], last: voice && { who: voice.who!, ts: voice.ts }, waits: (waits.get(e.id) ?? []).map((w) => w.key),
      has: { media: pics.length, talk: spoken.length, words: mine.filter((l) => l.what === 'said').length },
    };
  });
  return { all, rows, media, talks };
}

/** Everybody on an open row of the board, with the talk that belongs to the row. */
function handsOf(f: Facts, join: ReturnType<typeof joiner>): Map<string, Hand[]> {
  const taken = new Set<string>();
  const near = f.talks.filter((t) => f.now - at(t.start) < 12 * 3_600_000);
  const all = f.board.filter((r) => !r.closed).flatMap((row) => {
    const found = talksFor(row, near, taken);
    for (const t of found) taken.add(t.page);
    return (found.length ? found : [undefined]).map((talk, i) => ({
      effort: join.ofHand(row, talk),
      hand: { key: talk?.page ?? `${row.who}|${row.began}|${i}`, who: called(row.who), depts: f.deptsOf?.(row.who) ?? [], does: said(row.due), since: row.began, until: row.began + row.limit * 60_000,
        talk: talk && { path: recordOf({ paths: DIR }, talk.page), title: talk.title } } as Hand,
    }));
  });
  return new Map([...by(all, (x) => x.effort)].map(([id, some]) => [id, some.map((x) => x.hand)]));
}

/** A page of lines, and the hour to ask on with. Lines of the last hour on the page go along together, so none is lost between two pages. */
export function pageOf(lines: Line[], before: number | undefined, most: number): { lines: Line[]; older?: number } {
  const rest = before === undefined ? lines : lines.filter((l) => l.ts < before);
  let n = Math.min(most, rest.length);
  while (n > 0 && n < rest.length && rest[n].ts === rest[n - 1].ts) n++;
  return { lines: rest.slice(0, n), older: n < rest.length ? rest[n - 1].ts : undefined };
}
