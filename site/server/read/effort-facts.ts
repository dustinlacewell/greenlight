/**
 * Gathers what Now and Cooking are made of, and keeps it a few seconds: however many pages look, the disk is
 * asked once. The film, its talk and the board come from the state that is held anyway; only the folders of pictures,
 * the record's index and the two pages of the efforts are looked at here. Nothing is written, nothing is locked.
 */
import { DIR, pages as at, isIn, folderTalk } from '../../shared/folders.ts';
import { filmTree } from './film-tree.ts';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { foldCards } from '../../shared/fold.ts';
import type { EffortRow, Shot, TalkLine, TalkTurn } from '../../shared/effort.ts';
import type { State } from '../../shared/types.ts';
import { cardOf, readTurns } from '../model/card-page.ts';
import { answersTo, jobKey } from '../model/card-pictures.ts';
import { among, chat } from '../model/chat.ts';
import { joiner, type Joiner } from '../model/effort-join.ts';
import { askKey, waitKey } from '../../shared/waits.ts';
import { pageOf, tell, type Told, type Waits } from '../model/effort-page.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { cardNotes, workFiles, workFolders } from './card-notes.ts';
import { effortsIn } from './efforts-now.ts';
import { readSteps } from './efforts.ts';
import { part, type Part } from './part.ts';
import { rightNow } from './right-now.ts';
import { looked } from './looked.ts';
import { shotAt } from './shot-at.ts';
import { read } from './studio-disk.ts';
import { departmentsIn } from './studio-facts.ts';
import { came, front } from './studio-parse.ts';
import { pageTurns } from '../../../core/formats/record.ts';
import { voices } from '../../../core/formats/talk.ts';
import { rows } from './studio-record.ts';
import { readTimeline } from '../../../core/formats/timeline.ts';
import { recordOf } from '../../../core/production.ts';

const KEEP = 2500;
const DAY = 24 * 3_600_000;

interface Kept { at: number; told: Told; join: Joiner; files: Shot[]; pages: Map<string, string[]> }
const held = new Map<string, { at: number; facts: Promise<Kept> }>();

function waitsIn(film: State | undefined): Waits[] {
  if (!film) return [];
  const options = (thing?: string) => film.choices.find((c) => c.thing === thing)?.options.map((o) => o.media.path) ?? [];
  return [...film.waiting.map((w) => ({ key: waitKey(w), files: w.type === 'choice' ? options(w.thing) : w.file ? [w.file] : [], thing: w.thing })),
    ...film.asks.map((a) => ({ key: askKey(a), files: a.picture ? [a.picture.path] : [], thing: a.about }))];
}

async function gather(root: string, film: State | undefined, now: number): Promise<Kept> {
  const { folders, files, holds } = await looked(root);
  const byPath = new Map(files.map((f) => [f.path, f]));
  const efforts = effortsIn(root, film);
  const things = filmTree(root).sections.flatMap((s) => s.scenes).flatMap((c) => c.shots).map(({ id, where }) => ({ id, where }));
  const told = tell({
    now, efforts, things, files, steps: readSteps(read(root, at.steps) ?? '').items, entries: foldCards(film?.entries ?? []),
    board: film?.board ?? [], talks: rows(root), shot: (path) => byPath.get(path) ?? shotAt(root, path), waits: waitsIn(film), deptsOf: departmentsIn(root).ofWho,
  });
  const own = joiner(efforts, things);
  const pages = new Map<string, string[]>();
  for (const folder of folders) {
    if (!holds(folder, 'talk.md')) continue;
    const effort = own.ofFile(folder);
    if (effort) pages.set(effort, [...(pages.get(effort) ?? []), folderTalk(folder)]);
  }
  for (const row of told.rows) row.has.talk += pages.get(row.id)?.length ?? 0;
  return { at: now, told, join: own, files, pages };
}

function facts(root: string, film: State | undefined): Promise<Kept> {
  const have = held.get(root);
  if (have && Date.now() - have.at < KEEP) return have.facts;
  const next = gather(root, film, Date.now());
  held.set(root, { at: Date.now(), facts: next });
  next.catch(() => held.delete(root));
  return next;
}
/** After something was written, the next one who asks sees it. */
export const forget = (root: string): void => { held.delete(root); };

const stampOf = (s: string) => Date.parse(s.replace(' ', 'T')) || 0;
function lineOf(root: string, t: TalkRow): TalkLine {
  const path = recordOf({ paths: DIR }, t.page);
  const back = pageTurns(front(read(root, path) ?? '').body).filter((x) => x.who === 'maker').pop();
  return { path, title: t.title, came: back && came(back.text), start: stampOf(t.start), last: stampOf(t.last), turns: t.turns };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function pageLine(root: string, path: string): TalkLine {
  const text = read(root, path) ?? '';
  const { mtimeMs } = statSync(join(root, path));
  return { path, title: cap(/^# (?:Talk: )?(.+)$/m.exec(text)?.[1] ?? 'The makers to each other'), start: mtimeMs, last: Math.round(mtimeMs), turns: voices(text).length, among: true };
}

const LINES = 40;

/** Everything under /api/efforts and /api/card. Undefined: there is no such effort or talk. */
export async function effortAnswer(root: string, film: State | undefined, url: URL): Promise<Part | undefined> {
  const [, , door, id, tab] = url.pathname.split('/').map(decodeURIComponent);
  const before = Number(url.searchParams.get('before')) || undefined;
  if (door === 'effort-talk') return talkAnswer(root, url.searchParams.get('path') ?? '');
  const { told, join: own, files, pages } = await facts(root, film);
  if (door === 'card') {
    const now = Date.now();
    const turns = readTurns(read(root, `${at.queue}/log.txt`) ?? '').slice(-400);
    const [{ card }, notes, folders] = await Promise.all([rightNow(root, now), cardNotes(root), workFolders(root)]);
    const mute = turns.filter((t) => now - t.ts < DAY && !notes.has(jobKey(t.who, t.what)));
    const old = await workFiles(root, [...new Set(mute.flatMap((t) => answersTo(t.who, t.what, folders)))]);
    return part(cardOf({ now, card, turns, files: [...files, ...old], folders, notes, shot: (path) => shotAt(root, path), join: own }));
  }
  if (!id) return part({ efforts: told.rows satisfies EffortRow[] });
  if (!told.rows.some((r) => r.id === id)) return;
  const mine = told.all.filter((l) => l.effort === id);
  if (tab === 'media') return part({ media: told.media.get(id) ?? [] });
  if (tab === 'words') return part(pageOf(mine.filter((l) => l.what === 'said'), before, 200));
  if (tab === 'talk') {
    const talks = [...(told.talks.get(id) ?? []).map((t) => lineOf(root, t)), ...(pages.get(id) ?? []).map((p) => pageLine(root, p))];
    return part({ talks: talks.sort((a, b) => b.last - a.last) });
  }
  return part(pageOf(mine, before, LINES));
}

/** One talk, turn by turn: a page of the record, or a page on which makers write to each other. */
function talkAnswer(root: string, path: string): Part | undefined {
  const recorded = isIn(path, DIR.record) && path.endsWith('.md');
  if (!recorded && !(isIn(path, DIR.areas) && path.endsWith('/talk.md'))) return;
  const text = read(root, path);
  if (text === undefined) return;
  const all: TalkTurn[] = recorded ? chat(pageTurns(front(text).body)) : among(voices(text));
  return part({ turns: all });
}
