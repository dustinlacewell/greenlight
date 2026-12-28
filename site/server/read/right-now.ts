/**
 * What goes on at this moment, read from the disk when Cooking asks (/api/card). The
 * line of the card is only read, never locked. Where the board and the disk differ, the disk is told.
 */
import { departmentIds } from './studio-facts.ts';
import { DIR, pages, short } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { CardJob, Maker, Pic, RightNow } from '../../shared/right-now.ts';
import type { BoardRow } from '../../shared/types.ts';
import { bestFirst, jobKey, sureness, type Note } from '../model/card-pictures.ts';
import { answers, countIn, deptOf, howMany, nameOf, readTicket, readyAt, said, talksFor, tokens, workWords, type Ticket } from '../model/right-now-words.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { readBoard } from './board.ts';
import { cardNotes, there } from './card-notes.ts';
import { eye, type Eye } from './right-now-disk.ts';
import { mtime, read } from './studio-disk.ts';
import { rows } from './studio-record.ts';

const HOUR = 3_600_000;

/** A program that is there answers to its number. A ticket whose program ended is a dead one. */
const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };

function line(root: string): Ticket[] {
  let names: string[];
  try { names = readdirSync(join(root, pages.queue)).filter((n) => n.endsWith('.ticket')).sort(); } catch { return []; }
  return names.flatMap((n) => {
    try { const t = readTicket(n.slice(0, -7), readFileSync(join(root, pages.queue, n), 'utf8')); return t && alive(t.pid) ? [t] : []; } catch { return []; }
  });
}

/** cache/now/<id>.json: what a program says of itself (the queue's page). It counts while the program lives. */
interface Said { pid?: number; film?: string; shot?: string; done?: number; of?: number; picture?: string }
function lines(root: string): Said[] {
  try {
    return readdirSync(join(root, pages.jobs)).filter((n) => n.endsWith('.json')).flatMap((n) => {
      try { return [JSON.parse(readFileSync(join(root, pages.jobs, n), 'utf8')) as Said]; } catch { return []; }
    });
  } catch { return []; }
}

/** What is written of a work and what came out of it are two halves of one thing. */
const bare = (path: string) => short(path).replace(/\/(try|tries|tests?|builds?)(?=\/)/g, '');
const within = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);

/** The work a folder belongs to: without the folders of single pictures under it. */
const LOW = /(^|[-_.])(frames?|parts?|pictures?|cache|work|f\d+)([-_.]|$)/i;
function workOf(rel: string): string {
  const parts = bare(rel).split('/');
  while (parts.length > 2 && LOW.test(parts[parts.length - 1])) parts.pop();
  return parts.join('/');
}

function thingFinder(root: string) {
  const scenes = filmTree(root).sections.flatMap((s) => s.scenes);
  const shots = scenes.flatMap((c) => c.shots).flatMap((h) => h.where.map((w) => ({ id: h.id, w: bare(w.replace(/\/?\*$/, '')) }))).sort((a, b) => b.w.length - a.w.length);
  return (work: string): string | undefined => shots.find((s) => within(work, s.w))?.id ?? scenes.find((c) => work.split('/').includes(c.id))?.id;
}

type Finder = ReturnType<typeof thingFinder>;
interface Placed { maker: Maker; work?: string; /** the words it is known by */ words?: string[] }

/** The folder that answers best. `moved`: something landed there since the maker began, which makes it the likelier. */
function best(works: string[], words: string[], keep: (w: string) => boolean, moved: (w: string) => boolean): string | undefined {
  let top: { w: string; score: number } | undefined;
  for (const w of works) {
    if (!keep(w)) continue;
    const heard = answers(words, w);
    const score = heard && heard + (moved(w) ? 1 : 0) - w.split('/').length * 0.01;
    if (!top || score > top.score) top = { w, score };
  }
  return top && top.score > 0.9 ? top.w : undefined;
}

/** The folder a maker works in: the one its talk names deepest, or the one its words name inside the same scene. */
function workFor(row: BoardRow, talk: TalkRow | undefined, works: Map<string, number>, began: number): string | undefined {
  if (row.scene === '-' && !/stock/i.test(row.who)) return;
  const named = (talk?.works ?? []).map((w) => w.replace(/\/[^/]+\.\w+$/, '')).filter((w) => /^(areas|stock)\//.test(w));
  const scene = /stock/i.test(row.who) ? 'stock' : (named[0] ?? `areas/${row.scene}`).split('/').slice(0, 2).join('/');
  const all = [...works.keys()];
  const known = all.some((w) => within(w, scene));
  const words = tokens(talk && howMany(row.who) > 1 ? nameOf(talk.title) : `${row.who} ${talk ? nameOf(talk.title) : ''} ${row.due}`).filter((w) => !tokens(scene).includes(w));
  const inside = best(all, words, (w) => (known ? within(w, scene) && w !== scene : w.split('/').length > 2), (w) => works.get(w)! >= began - 60_000);
  const given = scene === 'stock' ? undefined : named.map(bare).filter((w) => works.has(w) && w !== scene).sort((a, b) => b.split('/').length - a.split('/').length)[0];
  if (given && inside && !within(inside, given) && answers(words, inside) < 1.5) return given;
  return inside ?? given;
}

async function deep(full: string, more: number): Promise<number[]> {
  try {
    const own = (await stat(full)).mtimeMs;
    if (!more) return [own];
    const inside = await readdir(full, { withFileTypes: true });
    return [own, ...(await Promise.all(inside.map(async (e) => (e.isDirectory() ? deep(join(full, e.name), more - 1) : [(await stat(join(full, e.name))).mtimeMs])))).flat()];
  } catch { return []; }
}

async function makers(root: string, now: number, all: string[], look: Eye, thing: Finder): Promise<Placed[]> {
  const works = new Map<string, number>();
  for (const r of all) works.set(workOf(r), Math.max(works.get(workOf(r)) ?? 0, ...look.files(r).map((f) => f.mtime)));
  const board = readBoard(read(root, pages.board) ?? '', new Date(now)).rows.filter((r) => !r.closed);
  const talks = rows(root).filter((t) => now - Date.parse(t.start.replace(' ', 'T')) < 12 * HOUR);
  const taken = new Set<string>();
  const each = board.flatMap((row) => {
    const found = talksFor(row, talks, taken);
    for (const t of found) taken.add(t.page);
    return (found.length ? found : [undefined]).map((talk) => ({ row, talk }));
  });
  return Promise.all(each.map(async ({ row, talk }): Promise<Placed> => {
    const since = talk ? Date.parse(talk.start.replace(' ', 'T')) : Math.min(row.began, now);
    const work = workFor(row, talk, works, since);
    const folders = work ? all.filter((r) => within(bare(r), work)) : [];
    await look.freshen(folders);
    const words = tokens(`${row.who} ${talk?.title ?? ''}`);
    const books = row.stage === 'handbook' ? row.who.split(/[^a-z-]+/).filter(Boolean).map((d) => join(root, DIR.departments, d, 'handbook')) : [];
    const times = books.length ? (await Promise.all(books.map((b) => deep(b, 1)))).flat().map(Math.round) : folders.flatMap((r) => look.files(r).map((f) => f.mtime));
    // what lay there before this maker came is no sign of it
    const last = Math.max(0, ...times);
    const sign = last > since - 5 * 60_000 ? last : undefined;
    return { work, words, maker: {
      key: talk?.page ?? `${row.who}|${row.began}`, dept: deptOf(row, talk, departmentIds(root)), ...workWords(row, talk),
      thing: (work && thing(work)) ?? thing(`areas/${row.scene}`), since, due: row.began + row.limit * 60_000,
      sign, back: talk && backAt(root, talk, sign), picture: await look.newest(folders),
      talk: talk && { path: `${DIR.record}/${talk.page}`, title: talk.title },
    } };
  }));
}

/** The last word in the talk is the maker's report, and its folder has stood still since. */
function backAt(root: string, talk: TalkRow, sign = 0): number | undefined {
  const last = [...(read(root, `${DIR.record}/${talk.page}`) ?? '').matchAll(/^## \d\d:\d\d (The \w+)/gm)].pop()?.[1];
  const ts = Date.parse(talk.last.replace(' ', 'T'));
  return last === 'The maker' && sign < ts + 2 * 60_000 ? ts : undefined;
}

function progress(root: string, folder: string, work: string, all: string[], look: Eye, came: number): { done: number; of: number } | undefined {
  const logs = all.filter((r) => bare(r) === work || r === folder).flatMap((r) => look.files(r).filter((f) => f.name.endsWith('.log')).map((f) => ({ rel: r, f: { ...f, mtime: mtime(root, `${r}/${f.name}`) } })))
    .filter((x) => x.f.mtime > came - 1000 && x.f.size < 400_000).sort((a, b) => b.f.mtime - a.f.mtime);
  for (const { rel, f } of logs) { const c = countIn(read(root, `${rel}/${f.name}`) ?? ''); if (c) return c; }
}

async function job(root: string, t: Ticket, all: string[], look: Eye, thing: Finder, crew: Placed[], own: Said | undefined, notes: Note[], now: number): Promise<CardJob> {
  const words = tokens(`${t.who} ${t.what}`);
  const shown = all.filter((r) => look.images(r).length > 0);
  const newestIn = (r: string) => Math.max(0, ...look.images(r).map((f) => f.mtime));
  const ranked = shown.map((r) => ({ r, score: answers(words, bare(r)) })).filter((x) => x.score >= 1)
    .sort((a, b) => Math.round((b.score - a.score) * 2) || newestIn(b.r) - newestIn(a.r));
  // One program at a time is on the card: where no folder bears its name, the one that fills while it holds is its own.
  const landed = !ranked.length && t.since ? shown.map((r) => ({ r, at: newestIn(r) })).filter((x) => x.at > t.since! + 1000).sort((a, b) => b.at - a.at)[0]?.r : undefined;
  const folder = ranked[0]?.r ?? landed;
  const work = folder && workOf(folder);
  // By its folder; else by the name the program stands in line with, where that name fits one maker alone.
  const called = crew.filter((c) => tokens(t.who).some((w) => c.words?.includes(w)));
  const mine = (work && crew.find((c) => c.work && (within(work, c.work) || within(c.work, work)))) || (called.length === 1 ? called[0] : undefined);
  const frames = folder ? look.images(folder).filter((f) => /\d{3,}\.\w+$/.test(f.name)) : [];
  const count = own?.of ? { done: own.done ?? 0, of: own.of } : folder && work ? progress(root, folder, work, all, look, t.came) : undefined;
  const told = bestFirst(notes).find((n) => there(root, n.path))?.path ?? (own?.picture && there(root, own.picture) ? own.picture : undefined);
  const picture: Pic | undefined = told ? { path: told, mtime: mtime(root, told) } : folder ? await look.newest([folder]) : undefined;
  return {
    key: t.key, name: own?.film ?? mine?.maker.what ?? said(t.what.replace(/\.(mp4|png)$/, '') || t.who),
    thing: own?.shot ?? (work && thing(work)), since: t.since ?? t.came, picture,
    done: count?.done ?? (frames.length > 3 ? frames.length : undefined), of: count?.of,
    ready: count && readyAt(frames.map((f) => f.mtime).filter((m) => m > t.came), count.of - count.done, now),
    guessed: picture && !told && !sureness(t.who, t.what, picture.path, []) ? true : undefined, maker: mine?.maker.key,
  };
}

const eyes = new Map<string, Eye>();

export async function rightNow(root: string, now = Date.now()): Promise<RightNow> {
  const look = eyes.get(root) ?? eye(root);
  eyes.set(root, look);
  const all = await look.look();
  const thing = thingFinder(root);
  const crew = await makers(root, now, all, look, thing);
  const own = lines(root);
  const queue = line(root);
  const notes = await cardNotes(root);
  const jobs = await Promise.all(queue.map(async (t) => ({ t, j: await job(root, t, all, look, thing, crew, own.find((o) => o.pid === t.pid), notes.get(jobKey(t.who, t.what)) ?? [], now) })));
  const holder = jobs.find((x) => x.t.since);
  // A film that goes to the back of the line for its next pictures stands there once.
  const waits = jobs.filter((x, i) => x !== holder && !jobs.some((y, k) => (y === holder || k < i) && y !== x && y.j.name === x.j.name && y.j.picture?.path === x.j.picture?.path));
  for (const { maker } of crew) {
    const at = [holder, ...waits].find((x) => x?.j.maker === maker.key);
    if (!at) continue;
    maker.card = at === holder ? 'holds' : 'waits';
    const { picture } = at.j;
    if (picture && picture.mtime > (maker.picture?.mtime ?? 0)) Object.assign(maker, { picture, sign: Math.max(picture.mtime, maker.sign ?? 0) });
  }
  // Who is on the card or in its line works, whether the board has a row for it or not.
  for (const { j, t } of jobs.filter((x) => !x.j.maker && (x === holder || waits.includes(x)))) {
    crew.push({ maker: { key: j.key, what: j.name, thing: j.thing, since: t.came, sign: j.picture?.mtime, picture: j.picture, card: j === holder?.j ? 'holds' : 'waits' } });
  }
  const hourOf = (path: string) => { try { return Math.round(statSync(join(root, path)).mtimeMs); } catch { return; } };
  const lock = holder ? undefined : hourOf(`${DIR.cache}/gpu_long.lock`);
  return {
    at: now, makers: crew.map((c) => c.maker),
    card: { holder: holder?.j, waits: waits.map((w) => w.j), freeSince: holder ? undefined : hourOf(`${pages.queue}/log.txt`),
      // between two turns the lock stands for a moment without a name
      outside: lock && now - lock > 15_000 ? true : undefined },
  };
}
