/**
 * /api/made-list: which shots have something behind them, and what: how it was made, its drafts as one film, and what
 * a stranger thought. It is told from what is there already for each shot, and kept until the film changes.
 */
import { filmTree } from './film-tree.ts';
import type { MadePic } from '../model/made-types.ts';
import { workOn, type WorkOn } from './made.ts';
import { draftsOf, FEWEST, stillOf } from './play.ts';
import { watchedOf } from './stranger.ts';
import { read } from './studio-disk.ts';
import { readTimeline, type RawShot } from '../../../core/formats/timeline.ts';

export interface MadeRow {
  shot: string;
  made?: WorkOn;
  play?: { drafts: number; pic: MadePic };
  /** the films a stranger watched, the newest first */
  watched?: { path: string; mtime: number; thoughts: number; first: string }[];
}

async function rowOf(root: string, shot: RawShot): Promise<MadeRow> {
  const made = workOn(root, shot.id);
  const drafts = draftsOf(root, shot.id)?.drafts ?? [];
  const pic = async (at: number) => (drafts[at] ? stillOf(root, drafts[at]) : undefined);
  const films = watchedOf(root, shot).films;
  return {
    shot: shot.id,
    // A draft from the middle of the way: the shot itself stands beside it already.
    ...(made ? { made: { ...made, pic: made.pic ?? (await pic(Math.floor(drafts.length / 2))) } } : {}),
    ...(drafts.length >= FEWEST ? { play: { drafts: drafts.length, pic: (await pic(0))! } } : {}),
    ...(films.length ? { watched: films.map((f) => ({ path: f.path, mtime: f.mtime, thoughts: f.seen.length || f.sight!.strangers.length, first: f.seen[0]?.words ?? f.sight!.strangers[0].lines[0] })) } : {}),
  };
}

/** Every shot that has at least one of the three, in the order of the film. */
export async function madeList(root: string): Promise<MadeRow[]> {
  const shots = filmTree(root).sections.flatMap((s) => s.scenes).flatMap((c) => c.shots);
  const rows = await Promise.all(shots.map((s) => rowOf(root, s)));
  return rows.filter((r) => r.made || r.play || r.watched);
}

/** What makers write into their folders is seen by the film's own reading within a minute. */
const KEPT_MS = 60_000;
const held = new Map<string, { version: string; at: number; value: Promise<MadeRow[]> }>();

/** `version`: of the film as it was read last. */
export function madeListAnswer(root: string, version: string, now = Date.now()): Promise<MadeRow[]> {
  const have = held.get(root);
  if (have?.version === version && now - have.at < KEPT_MS) return have.value;
  const value = madeList(root);
  held.set(root, { version, at: now, value });
  value.catch(() => held.delete(root));
  return value;
}
