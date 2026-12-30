/** What makers handed in, and what a job still owes before it may hand in (docs/formats/hand-ins.md). */
import { join } from 'node:path';
import { newestBegun } from '../core/formats/begun.ts';
import { HAND_IN, type Changed, type HandIn } from '../core/formats/hand-ins.ts';
import { changedFiles, won as wonIn } from '../core/formats/lookbacks.ts';
import { byPath } from '../core/formats/text.ts';
import { when } from '../core/formats/times.ts';
import { at, handsOn, keeps, lookBackOf, page, pageNamed, shown } from '../core/production.ts';
import { lacks } from '../core/rules/look-backs.ts';
import { markOf, matching, mtime } from '../core/store/files.ts';
import type { Desk } from './command.ts';
import { difference } from './difference.ts';

type At = Pick<Desk, 'production' | 'now' | 'run'>;

/** Oldest first. */
export const handIns = ({ production: p }: Pick<At, 'production'>): HandIn[] =>
  matching(at(p, p.pages.handIns), '*.json').map((file) => HAND_IN.parse(page(p, `${p.pages.handIns}/${file}`)));
export const newestHandIn = (desk: Pick<At, 'production'>, job: string): HandIn | undefined => handIns(desk).findLast((h) => h.job === job);
/** The hand-in of exactly this file, whatever it is called now. */
export function handInOf(desk: Pick<At, 'production'>, file: string): HandIn | undefined {
  const mark = markOf(join(desk.production.root, file));
  return handIns(desk).findLast((h) => h.files.some((f) => f.mark === mark));
}

/** What a job learned, changed and won since it began, or since it last handed something in; and why that is not enough. */
export interface Account { since?: Date; lacks: string[]; text: string; changed: Changed[]; won: { what: string; path: string }[] }

export const neverBegan = (job: string): string => `the maker of ${job} never ran \`greenlight begin\`, so the vision, the place and the craft were not read`;

export function account(desk: At, job: string): Account {
  const p = desk.production;
  const owes = (since: Date | undefined, why: string): Account => ({ since, lacks: [why], text: '', changed: [], won: [] });
  const begun = newestBegun(page(p, p.pages.begun), job);
  if (!begun) return owes(undefined, neverBegan(job));
  const before = handIns(desk).filter((h) => h.job === job);
  const since = new Date(Math.max(...[begun.at, ...before.map((h) => h.at)].map((t) => Number(when(t.slice(0, 16), desk.now()) ?? 0))));
  const back = at(p, lookBackOf(p, job));
  const text = page(p, lookBackOf(p, job));
  if (!text) return owes(since, `no look-back of this job: greenlight look-back ${job}`);
  const fresh = mtime(back) >= since.getTime() / 1000 && !before.some((h) => h.backMark === markOf(back));
  const told = new Set(before.flatMap((h) => h.changed).map((c) => `${c.path} ${c.mark}`));
  const changed = changes(desk, text, since).filter((c) => !told.has(`${c.path} ${c.mark}`));
  const won = kept(desk, text, since);
  return { since, lacks: lacks(text, { fresh, changed: changed.length, kept: won.length }), text, changed, won };
}

/** The pages a look-back names that the next maker is handed, and that are truly different. */
function changes(desk: At, text: string, since: Date): Changed[] {
  const p = desk.production;
  const named = new Set(changedFiles(text).flatMap((name) => pageNamed(p, name) ?? []));
  return [...named].filter((full) => handsOn(p, full)).map((full) => ({ full, path: shown(p, full) })).sort((a, b) => byPath(a.path, b.path)).flatMap(({ full, path }) => {
    const diff = difference(desk, path, since);
    return diff === undefined ? [] : [{ path, mark: markOf(full), diff }];
  });
}

/** Of the things won, those that stand new or better where others can call them. */
const kept = (desk: At, text: string, since: Date): Account['won'] => wonIn(text).flatMap(({ what, file }) => {
  const full = pageNamed(desk.production, file);
  const path = full && keeps(desk.production, full) ? shown(desk.production, full) : undefined;
  return path && difference(desk, path, since) !== undefined ? [{ what, path }] : [];
});
