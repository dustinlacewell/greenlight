/** What can be said of a talk from the record's index alone: whose work it was, its rivals, its critics. Pure. */
import { DIR } from '../../shared/folders.ts';
import type { StudioPlace, StudioTalk } from '../../shared/studio-types.ts';
import { plainName } from './studio-words.ts';
import { recordOf } from '../../../core/production.ts';

export interface TalkRow { page: string; title: string; model: string; start: string; last: string; turns: number; works: string[] }

const CRITIC = /\b(enemy|hunter|critic|stranger|opponent|adversary)\b/i;
export const isCritic = (title: string): boolean => CRITIC.test(title);

/** Pages that every maker reads or writes: naming one says nothing about where the maker worked. */
const PAPER = /^departments\/[^/]+\/(handbook|department)(\/|$)|^departments\/production\/open\/look-backs(\/|$)/;
const bare = (path: string) => path.replace(/\.md$/, '').replace(/\/+$/, '');
export const worked = (row: TalkRow): string[] => row.works.map(bare).filter((w) => !PAPER.test(w));
/** The places of rivalry: a scene's brief is read by every maker of the scene. */
const own = (row: TalkRow): string[] => worked(row).filter((w) => !/\/brief$/.test(w));

/** `path` is the folder or lies in it. */
export const liesIn = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);
export const belongs = (row: TalkRow, folders: string[]): boolean =>
  worked(row).some((w) => folders.some((f) => liesIn(w, bare(f))));

const NOWHERE: StudioPlace = { key: '', title: 'No place named' };

/**
 * The scene and place a talk worked on, from the folder it names most: in the areas one of them and at most one piece
 * of it; else the department, or the kind of stock. Tools that everyone names say nothing.
 */
export function placeOf(row: TalkRow, isFolder: (path: string) => boolean): StudioPlace {
  const said = worked(row);
  const [root, ...rest] = (said.find((w) => !w.startsWith('stock/tool')) ?? said[0] ?? '').split('/');
  if (!rest.length) return NOWHERE;
  if (root !== 'areas') return { key: `${root}/${rest[0]}`, title: `${root === 'stock' ? 'Owned · ' : ''}${plainName(rest[0])}` };
  const deep = rest[1] && isFolder(`areas/${rest[0]}/${rest[1]}`) ? rest.slice(0, 2) : rest.slice(0, 1);
  return { key: `areas/${deep.join('/')}`, title: deep.map(plainName).join(' · ') };
}

const minutes = (stamp: string) => Date.parse(stamp.replace(' ', 'T')) / 60_000;

export function talkFacts(rows: TalkRow[], isFolder: (path: string) => boolean): Map<string, StudioTalk> {
  const critics = rows.filter((r) => isCritic(r.title)).map((r) => ({ row: r, at: minutes(r.start), places: own(r) }));
  const firsts = rows.map((r) => ({ row: r, at: minutes(r.start), first: own(r)[0], critic: isCritic(r.title) }));
  return new Map(rows.map((row) => {
    const at = minutes(row.start);
    const places = own(row);
    const critic = isCritic(row.title);
    const rivals = critic || !places[0] ? 0
      : firsts.filter((o) => o.row !== row && !o.critic && o.first === places[0] && Math.abs(o.at - at) <= 30).length;
    const seen = critic ? [] : critics.filter((c) => c.at >= at && places.some((p) => c.places.some((q) => liesIn(p, q))));
    return [row.page, {
      path: recordOf({ paths: DIR }, row.page), title: row.title, model: row.model, start: row.start, last: row.last, turns: row.turns,
      rivals, critics: seen.map((c) => c.row.title), isCritic: critic, place: placeOf(row, isFolder),
    }];
  }));
}
