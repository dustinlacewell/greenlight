/**
 * The line of drafts of a shot, first to last: which files belong to it, and which of them are left out when there are
 * too many. By file time: a draft that was written over is gone.
 */
import { expand } from '../media/files.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import { production } from '../production.ts';
import { dailiesOf } from './dailies.ts';
import { size } from './made-disk.ts';
import type { Sent } from './sent.ts';
import type { RawScene, RawShot } from '../../../core/formats/timeline.ts';

export interface PlayFile { path: string; mtime: number; film?: boolean }

/** What a folder holds beside drafts: pictures of sounds, and pictures made to check a number. */
const ASIDE = /(^|\/)(sounds?|checks?|dbg|old|tmp|cache|refs?|search|work)\//i;
/** A picture narrower than this can't stand at full size. */
const NARROW = 600;
const ASIDE_FILE = /(^|[-_])(dbg|check|log|mask|depth|plot|graph|compare)[-_.\d]/i;

const isDraft = (name: string) => ['image', 'video'].includes(kindOf(name) ?? '') && !ASIDE_FILE.test(name);
const filesOf = (root: string, where: string[]): PlayFile[] => where.flatMap((w) => expand(root, w, isDraft))
  .filter((f) => !ASIDE.test(f.path) && (kindOf(f.path) === 'video' || (size(root, f.path)?.w ?? NARROW) >= NARROW))
  .map(({ path, mtime }) => ({ path, mtime, ...(kindOf(path) === 'video' ? { film: true } : {}) }));

/** A shot whose line in the timeline says that the ones above it took over from it. */
const gaveOver = (s: RawShot) => /\babove took over from it\b/i.test(s.line);
/** With fewer a shot has no way of its own yet; and where so many were put out to be shown, the tests stay in the workshop. */
const ENOUGH = 4;

/** Every draft there is, oldest first. A shot with few of its own begins with those of the try it took over from. */
export function lineOf(root: string, scenes: RawScene[], shot: Pick<RawShot, 'id' | 'where'>): PlayFile[] {
  const folder = production.extras.dailies;
  const put = dailiesOf(root, scenes);
  const own = (s: Pick<RawShot, 'id' | 'where'>) => filesOf(root, [...s.where, ...(put.get(s.id) ?? [])]);
  const mine = own(shot);
  const beside = scenes.find((c) => c.shots.includes(shot as RawShot))?.shots ?? [];
  const before = mine.length && mine.length < ENOUGH ? beside.slice(beside.indexOf(shot as RawShot) + 1).filter(gaveOver).flatMap(own) : [];
  const files = [...before, ...mine];
  const all = [...new Map(files.map((f) => [f.path, f])).values()].sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path));
  const shown = folder ? all.filter((f) => f.path.startsWith(`${folder}/`)) : [];
  return shown.length >= ENOUGH ? shown : all;
}

/** Films shown at one moment were made side by side: the one they spoke about is the one that led on, so it comes last of them. */
export function chosenLast<T extends PlayFile>(all: T[], spoken: (f: T) => boolean, sent: Sent[]): T[] {
  let out = all;
  for (const ts of new Set(sent.map((s) => s.ts))) {
    const together = out.filter((f) => sent.some((s) => s.ts === ts && s.file === f.path));
    const [chosen, ...more] = together.filter(spoken);
    const last = together.at(-1);
    if (!chosen || more.length || chosen === last) continue;
    out = out.filter((f) => f !== chosen).flatMap((f) => (f === last ? [f, chosen] : [f]));
  }
  return out;
}

const stem = (path: string) => path.replace(/\.\w+$/, '').replace(/[\d_-]+[a-z]?$/i, '');

/** At most `most`: of two neighbours most alike in name and hour the older one goes, a film last. Never the first, the last, or one of `kept`. */
export function thin<T extends PlayFile>(all: T[], most: number, kept: (f: T) => boolean): T[] {
  const left = [...all];
  while (left.length > most) {
    let least = -1;
    let how = Infinity;
    for (let i = 1; i < left.length - 1; i++) {
      if (kept(left[i])) continue;
      const next = left[i + 1];
      const apart = (next.mtime - left[i].mtime + 1000) * (stem(next.path) === stem(left[i].path) ? 0.15 : 1) * (left[i].film ? 4 : 1);
      if (apart < how) [how, least] = [apart, i];
    }
    if (least < 0) break;
    left.splice(least, 1);
  }
  return left;
}
